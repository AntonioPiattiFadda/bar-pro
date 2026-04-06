import QRCode from 'qrcode';
import type { MpCredentials, MpQRItem } from '@/types/integrations/mercadoPago/mercadoPago';
import type { Terminal } from '@/types/terminals';
import { supabase } from './index';

export type { MpCredentials, MpQRItem };

const PROXY_URL = `${import.meta.env.VITE_APP_SUPABASE_URL}/functions/v1/mp-proxy`;

let mpCredentials: MpCredentials | null = null;
let mpPosConfig: Pick<Terminal, 'mp_point_device_id' | 'mp_pos_external_id' | 'mp_qr_image_url'> | null = null;

export function setMpCredentials(creds: MpCredentials) {
  mpCredentials = creds;
}

export function setMpPosConfig(config: Pick<Terminal, 'mp_point_device_id' | 'mp_pos_external_id' | 'mp_qr_image_url'> | null) {
  mpPosConfig = config;
}


/** Proxy todas las llamadas a la MP API a través de la Supabase Edge Function. */
async function mpFetch(path: string, options: RequestInit = {}, tokenOverride?: string): Promise<Response> {
  const token = tokenOverride ?? mpCredentials?.access_token;
  if (!token) throw new Error('MercadoPago credentials not loaded');

  const { data: { session } } = await supabase.auth.getSession();

  const proxyHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
    'x-mp-token': token,
    'x-mp-path': path,
    apikey: import.meta.env.VITE_APP_SUPABASE_ANON_KEY,
  };

  proxyHeaders['Authorization'] = `Bearer ${session?.access_token ?? import.meta.env.VITE_APP_SUPABASE_ANON_KEY}`;

  const originalMethod = options.method ?? 'GET';

  if (originalMethod !== 'GET') {
    proxyHeaders['x-idempotency-key'] = `${Date.now()}-${Math.random()}`;
  }

  // PATCH y DELETE los enviamos como POST con override para evitar bloqueos de gateway
  const needsOverride = originalMethod === 'PATCH' || originalMethod === 'DELETE' || originalMethod === 'PUT';
  const fetchMethod = needsOverride ? 'POST' : originalMethod;
  if (needsOverride) {
    proxyHeaders['x-method-override'] = originalMethod;
  }

  return fetch(PROXY_URL, {
    method: fetchMethod,
    headers: proxyHeaders,
    body: options.body,
  });
}

// ─── Point Integration ────────────────────────────────────────────────────────

export async function listPointDevices() {
  const r = await mpFetch('/v1/point/integration-api/devices');
  return r.json();
}

export async function createPointIntent(
  amount: number,
  description: string,
  externalRef: string,
) {
  const deviceId = mpPosConfig?.mp_point_device_id;
  if (!deviceId) throw new Error('Terminal sin Point device configurado');
  const r = await mpFetch('/v1/orders', {
    method: 'POST',
    body: JSON.stringify({
      type: 'point',
      external_reference: externalRef,
      expiration_time: 'PT10M',
      transactions: {
        payments: [{ amount: amount.toFixed(2) }],
      },
      config: {
        point: {
          terminal_id: deviceId,
          print_on_terminal: 'no_ticket',
          ticket_number: externalRef.slice(0, 20),
        },
      },
      description,
    }),
  });
  const data = await r.json();
  return data;
}

export async function cancelPointIntent(orderId?: string) {
  if (!orderId) return { success: true };
  return cancelQROrder(orderId);
}

export async function checkPointIntent(orderId: string) {
  const r = await mpFetch(`/v1/orders/${orderId}`);
  const data = await r.json();
  return data;
}

// ─── QR Instore ───────────────────────────────────────────────────────────────

export async function createQROrder(
  items: MpQRItem[],
  totalAmount: number,
  externalRef: string,
) {
  if (totalAmount < 15) {
    return { order_id: null, qr_image: null, message: 'El monto mínimo para pago QR es $15.00' };
  }
  const posId = mpPosConfig?.mp_pos_external_id;
  if (!posId) return { order_id: null, qr_image: null, message: 'Terminal sin caja QR configurada' };

  const r = await mpFetch('/v1/orders', {
    method: 'POST',
    body: JSON.stringify({
      type: 'qr',
      total_amount: totalAmount.toFixed(2),
      description: 'Venta en tienda',
      external_reference: externalRef,
      expiration_time: 'PT10M',
      config: { qr: { external_pos_id: posId, mode: 'dynamic' } },
      transactions: { payments: [{ amount: totalAmount.toFixed(2) }] },
      items: items.map((it) => ({
        title: it.product_name,
        unit_price: it.price.toFixed(2),
        quantity: it.quantity,
        unit_measure: 'unit',
        external_code: String(it.product_id),
      })),
    }),
  });
  const data = (await r.json()) as {
    id?: string;
    type_response?: { qr_data?: string };
    [k: string]: unknown;
  };

  const qrData = data.type_response?.qr_data;
  if (!data.id || !qrData) return { ...data, order_id: null, qr_image: null };

  const qr_image = await QRCode.toDataURL(qrData, { width: 280, margin: 2 });
  return { ...data, order_id: data.id, qr_image };
}

export async function checkQROrder(orderId: string) {
  const r = await mpFetch(`/v1/orders/${orderId}`);
  const data = await r.json();
  return data;
}

export async function cancelQROrder(orderId: string) {
  const r = await mpFetch(`/v1/orders/${orderId}/cancel`, { method: 'POST' });
  if (r.status === 204) return { success: true };
  return r.json();
}

// ─── QR Mostrador (Modelo Híbrido) ────────────────────────────────────────────

export async function loadQRMostrador(
  items: MpQRItem[],
  totalAmount: number,
  externalRef: string,
): Promise<{ order_id: string | null; qr_image: string | null; error?: string }> {
  if (totalAmount < 15) {
    return { order_id: null, qr_image: null, error: 'El monto mínimo para pago QR es $15.00' };
  }
  const posId = mpPosConfig?.mp_pos_external_id;
  if (!posId) return { order_id: null, qr_image: null, error: 'Terminal sin caja QR configurada' };

  const r = await mpFetch('/v1/orders', {
    method: 'POST',
    body: JSON.stringify({
      type: 'qr',
      total_amount: totalAmount.toFixed(2),
      description: 'Venta en tienda',
      external_reference: externalRef,
      expiration_time: 'PT10M',
      config: { qr: { external_pos_id: posId, mode: 'hybrid' } },
      transactions: { payments: [{ amount: totalAmount.toFixed(2) }] },
      items: items.map((it) => ({
        title: it.product_name,
        unit_price: it.price.toFixed(2),
        quantity: it.quantity,
        unit_measure: 'unit',
        external_code: String(it.product_id),
      })),
    }),
  });
  const data = (await r.json()) as { id?: string; [k: string]: unknown };

  if (!data.id) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const d = data as any;
    const cause = d.causes?.[0]?.description ?? d.cause ?? '';
    const base = d.message ?? d.error ?? 'No se pudo cargar el QR del mostrador';
    const hint = r.status === 404
      ? ' — El POS no existe en esta cuenta. Corré el wizard de QR con el token de producción.'
      : '';
    return { order_id: null, qr_image: null, error: `${base}${cause ? ` (${cause})` : ''}${hint}` };
  }
  return { order_id: data.id, qr_image: null };
}

export async function deleteQRMostrador(orderId: string) {
  return cancelQROrder(orderId);
}

export async function checkQRMerchantOrder(orderId: string) {
  return checkQROrder(orderId);
}

export async function getQRImageUrl(): Promise<string> {
  const url = mpPosConfig?.mp_qr_image_url;
  if (!url) return '';
  try {
    const r = await fetch(url);
    if (!r.ok) return url;
    const buffer = await r.arrayBuffer();
    const base64 = btoa(String.fromCharCode(...new Uint8Array(buffer)));
    const contentType = r.headers.get('content-type') ?? 'image/png';
    return `data:${contentType};base64,${base64}`;
  } catch {
    return url;
  }
}

// ─── Setup Wizard ─────────────────────────────────────────────────────────────

export async function validateMpToken(accessToken: string) {
  const r = await mpFetch('/users/me', {}, accessToken);
  const data = await r.json();
  if (!r.ok || !data.id) return { error: data.message ?? 'Token inválido' };
  return { user_id: String(data.id) };
}

export async function createMpStore(params: {
  user_id: string;
  name: string;
  street_name: string;
  street_number: string;
  city_name: string;
  state_name: string;
  latitude: number;
  longitude: number;
  external_id: string;
}) {
  const userId = params.user_id || mpCredentials?.user_id;
  if (!userId) return { error: 'Sin user_id configurado' };
  const body = {
    name: params.name,
    external_id: params.external_id,
    location: {
      street_name: params.street_name,
      street_number: params.street_number,
      city_name: params.city_name,
      state_name: params.state_name,
      latitude: params.latitude,
      longitude: params.longitude,
    },
  };
  const r = await mpFetch(`/users/${userId}/stores`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
  const data = await r.json();
  if (!r.ok || !data.id) {
    const cause = data.causes?.[0]?.description;
    return { error: cause ?? data.message ?? 'No se pudo crear la sucursal' };
  }
  return { store_id: String(data.id), store_external_id: data.external_id ?? params.external_id };
}

async function _doCreateMpPos(params: {
  name: string;
  store_id: string;
  external_store_id: string;
  external_id: string;
  category: number;
}) {
  const body = {
    name: params.name,
    fixed_amount: false,
    store_id: params.store_id,
    external_store_id: params.external_store_id,
    external_id: params.external_id,
    category: params.category,
  };
  const r = await mpFetch('/pos', {
    method: 'POST',
    body: JSON.stringify(body),
  });
  const data = await r.json();
  return { r, data };
}

export async function createMpPos(params: {
  name: string;
  store_id: string;
  external_store_id: string;
  external_id: string;
  category: number;
}) {
  let { r, data } = await _doCreateMpPos(params);
  // MP tarda en indexar el external_store_id recién creado — reintenta con backoff
  if (!r.ok && data.error === 'non_existent_external_store_id') {
    const delays = [2000, 4000, 6000];
    for (const delay of delays) {
      await new Promise((res) => setTimeout(res, delay));
      ({ r, data } = await _doCreateMpPos(params));
      if (r.ok && data.id) break;
    }
  }
  if (!r.ok || !data.id) return { error: data.message ?? 'No se pudo crear la caja' };
  return {
    pos_id: String(data.id),
    pos_external_id: data.external_id ?? params.external_id,
    qr_uuid: data.uuid ?? null,
    qr_image_url: data.qr?.image ?? null,
  };
}

export async function listMpPointDevices() {
  // No filtramos por store_id — MP no siempre asocia la terminal al store correcto
  const url = `/terminals/v1/list?limit=50&offset=0`;
  // console.log('[MP] listMpPointDevices — GET', url);
  const r = await mpFetch(url);
  const data = await r.json();
  // console.log('[MP] listMpPointDevices raw response:', r.status, JSON.stringify(data));
  if (!r.ok) {
    throw new Error(`MP API ${r.status}: ${data?.message ?? data?.error ?? JSON.stringify(data)}`);
  }
  const devices = data?.data?.terminals ?? data?.terminals ?? data?.devices ?? [];
  return devices as { id: string; operating_mode: string; pos_id?: string; store_id?: string }[];
}

export async function activateMpPointPDV(deviceId: string) {
  return setMpPointMode(deviceId, 'PDV');
}

export async function setMpPointMode(deviceId: string, mode: 'PDV' | 'STANDALONE') {
  const r = await mpFetch('/terminals/v1/setup', {
    method: 'PATCH',
    body: JSON.stringify({ terminals: [{ id: deviceId, operating_mode: mode }] }),
  });
  if (r.status === 200 || r.status === 204) return { success: true };
  const data = await r.json();
  return { error: data.message ?? `No se pudo cambiar a modo ${mode}` };
}

// ─── Store & POS Management ───────────────────────────────────────────────────

async function safeJson(r: Response): Promise<Record<string, unknown>> {
  const ct = r.headers.get('content-type') ?? '';
  const text = await r.text();
  if (!ct.includes('application/json')) {
    return { _httpStatus: r.status, message: `HTTP ${r.status} — respuesta no-JSON` };
  }
  try {
    return JSON.parse(text);
  } catch {
    return { _httpStatus: r.status, message: `Respuesta no parseable: ${text.slice(0, 200)}` };
  }
}

export async function listMpStores() {
  const userId = mpCredentials?.user_id;
  if (!userId) return { error: 'Sin user_id configurado' };
  const r = await mpFetch(`/users/${userId}/stores/search?limit=50&offset=0`);
  const data = await safeJson(r);
  if (!r.ok) return { error: String(data.message ?? data.error ?? `HTTP ${r.status}`) };
  return {
    stores: (data.results ?? data.stores ?? data.data ?? []) as {
      id: string;
      name: string;
      external_id?: string;
      location?: { address_line?: string };
    }[],
  };
}

export async function editMpStore(storeId: string, params: { name?: string; street_name?: string; street_number?: string }) {
  const userId = mpCredentials?.user_id;
  if (!userId) return { error: 'Sin user_id configurado' };
  const r = await mpFetch(`/users/${userId}/stores/${storeId}`, {
    method: 'PUT',
    body: JSON.stringify(params),
  });
  const data = await safeJson(r);
  if (!r.ok) return { error: String(data.message ?? data.error ?? `HTTP ${r.status}`) };
  return { success: true };
}

export async function deleteMpStore(storeId: string) {
  const userId = mpCredentials?.user_id;
  if (!userId) return { error: 'Sin user_id configurado' };
  const r = await mpFetch(`/users/${userId}/stores/${storeId}`, { method: 'DELETE' });
  if (r.status === 200 || r.status === 204) return { success: true };
  const data = await safeJson(r);
  return { error: String(data.message ?? data.error ?? `HTTP ${r.status}`) };
}

export async function listMpPos(storeId?: string) {
  const params = new URLSearchParams({ limit: '50', offset: '0' });
  if (storeId) params.set('store_id', storeId);
  const r = await mpFetch(`/pos?${params}`);
  const data = await safeJson(r);
  if (!r.ok) return { error: String(data.message ?? data.error ?? `HTTP ${r.status}`) };
  return {
    pos: (data.data ?? data.results ?? []) as {
      id: string;
      name: string;
      external_id?: string;
      store_id?: string;
      uuid?: string;
      qr?: { image?: string };
    }[],
  };
}

export async function editMpPos(posId: string, params: { name?: string }) {
  const r = await mpFetch(`/pos/${posId}`, {
    method: 'PUT',
    body: JSON.stringify(params),
  });
  const data = await safeJson(r);
  if (!r.ok) return { error: String(data.message ?? data.error ?? `HTTP ${r.status}`) };
  return { success: true };
}

export async function deleteMpPos(posId: string) {
  const r = await mpFetch(`/pos/${posId}`, { method: 'DELETE' });
  if (r.status === 200 || r.status === 204) return { success: true };
  const data = await safeJson(r);
  return { error: String(data.message ?? data.error ?? `HTTP ${r.status}`) };
}

// ─── Geographic Data ──────────────────────────────────────────────────────────

const AR_STATES: { id: string; name: string }[] = [
  { id: 'AR-B', name: 'Buenos Aires' },
  { id: 'AR-C', name: 'Ciudad Autónoma de Buenos Aires' },
  { id: 'AR-K', name: 'Catamarca' },
  { id: 'AR-H', name: 'Chaco' },
  { id: 'AR-U', name: 'Chubut' },
  { id: 'AR-X', name: 'Córdoba' },
  { id: 'AR-W', name: 'Corrientes' },
  { id: 'AR-E', name: 'Entre Ríos' },
  { id: 'AR-P', name: 'Formosa' },
  { id: 'AR-Y', name: 'Jujuy' },
  { id: 'AR-L', name: 'La Pampa' },
  { id: 'AR-F', name: 'La Rioja' },
  { id: 'AR-M', name: 'Mendoza' },
  { id: 'AR-N', name: 'Misiones' },
  { id: 'AR-Q', name: 'Neuquén' },
  { id: 'AR-R', name: 'Río Negro' },
  { id: 'AR-A', name: 'Salta' },
  { id: 'AR-J', name: 'San Juan' },
  { id: 'AR-D', name: 'San Luis' },
  { id: 'AR-Z', name: 'Santa Cruz' },
  { id: 'AR-S', name: 'Santa Fe' },
  { id: 'AR-G', name: 'Santiago del Estero' },
  { id: 'AR-V', name: 'Tierra del Fuego' },
  { id: 'AR-T', name: 'Tucumán' },
];

const CITIES_BY_STATE: Record<string, { id: string; name: string }[]> = {
  'AR-X': [
    { id: 'cordoba', name: 'Córdoba' },
    { id: 'villa-carlos-paz', name: 'Villa Carlos Paz' },
    { id: 'rio-cuarto', name: 'Río Cuarto' },
    { id: 'san-francisco', name: 'San Francisco' },
    { id: 'villa-maria', name: 'Villa María' },
    { id: 'cosquin', name: 'Cosquín' },
    { id: 'alta-gracia', name: 'Alta Gracia' },
    { id: 'bell-ville', name: 'Bell Ville' },
    { id: 'laboulaye', name: 'Laboulaye' },
    { id: 'marcos-juarez', name: 'Marcos Juárez' },
    { id: 'villa-dolores', name: 'Villa Dolores' },
    { id: 'jesus-maria', name: 'Jesús María' },
    { id: 'la-falda', name: 'La Falda' },
    { id: 'dean-funes', name: 'Deán Funes' },
    { id: 'rio-tercero', name: 'Río Tercero' },
    { id: 'unquillo', name: 'Unquillo' },
    { id: 'monte-cristo', name: 'Monte Cristo' },
    { id: 'rio-segundo', name: 'Río Segundo' },
    { id: 'villa-general-belgrano', name: 'Villa General Belgrano' },
    { id: 'capilla-del-monte', name: 'Capilla del Monte' },
  ],
};

export function listMpStates(): { id: string; name: string }[] {
  return AR_STATES;
}

export function listMpCitiesByState(stateId: string): { id: string; name: string }[] {
  return CITIES_BY_STATE[stateId] ?? [];
}
