// Types de la API de MercadoPago — basados en la documentación oficial
// https://developers.mercadopago.com/developers/es/docs/mp-point/configure-terminal

// ─── Store (Sucursal) ─────────────────────────────────────────────────────────

/**
 * Ubicación de la sucursal.
 * Es fundamental completar correctamente toda la información de ubicación
 * (`city_name`, `state_name`, `latitude`, `longitude`). Los datos incorrectos
 * pueden causar errores en los cálculos de impuestos, impactando directamente
 * la facturación y la regularización fiscal.
 */
export interface MpApiStoreLocation {
  street_name: string;
  street_number: string;
  city_name: string;
  state_name: string;
  /** Debe ser el valor real con estándar decimal simple. Ej: -31.4201 */
  latitude: number;
  /** Debe ser el valor real con estándar decimal simple. Ej: -64.1888 */
  longitude: number;
  reference?: string;
  /** Solo devuelto por MP en la respuesta, no se envía en el request. */
  address_line?: string;
}

export interface MpApiBusinessHours {
  /** Formato "HH:MM" */
  open: string;
  /** Formato "HH:MM" */
  close: string;
}

/**
 * Sucursal de MP (store).
 * Representa una tienda física dentro de Mercado Pago.
 * Una sucursal puede tener una o más cajas vinculadas.
 * Se crea una vez por location y es compartida por todas las terminales del local.
 */
export interface MpApiStore {
  /** Identificador asignado a la sucursal por Mercado Pago. */
  id: string;
  /** Nombre de la sucursal. */
  name: string;
  /**
   * Identificador externo de la tienda para el sistema del integrador.
   * Puede contener cualquier valor alfanumérico de hasta 60 caracteres.
   * Debe ser único para cada sucursal. Ej: "SUC001".
   */
  external_id?: string;
  location: MpApiStoreLocation;
  business_hours?: Partial<Record<
    'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday' | 'sunday',
    MpApiBusinessHours[]
  >>;
  date_created?: string;
}

// ─── POS (Caja) ───────────────────────────────────────────────────────────────

/**
 * Código QR asociado a una caja.
 * Solo utilizable si se tiene integrada la solución de pago Código QR.
 */
export interface MpApiPosQr {
  /** URL de la imagen del QR. */
  image: string;
  /** URL del template en PDF para imprimir el QR con diseño de MP. */
  template_document: string;
  /** URL del template en imagen para imprimir el QR con diseño de MP. */
  template_image: string;
}

/**
 * Caja (POS) de MP.
 * Cada sucursal debe tener al menos una caja para poder operar.
 * Solo es posible configurar UNA terminal Point en modo PDV por caja.
 * Si se quieren integrar varias terminals Point, se debe crear una caja por cada una.
 */
export interface MpApiPos {
  /** Identificador asignado a la caja por Mercado Pago. */
  id: string;
  /** Nombre de la caja. */
  name: string;
  /**
   * Identificador externo de la caja para el sistema del integrador.
   * Debe ser único para cada caja. Límite de 40 caracteres. Ej: "SUC001POS001".
   */
  external_id: string;
  /** Identificador de la sucursal a la que pertenece la caja (devuelto por MP al crear la sucursal). */
  store_id: string;
  /** Identificador externo de la sucursal asignado por el integrador al momento de su creación. */
  external_store_id?: string;
  /**
   * Código MCC que indica el rubro al que pertenece el punto de venta.
   * Ej: 621102 (farmacias).
   */
  category: number;
  /** Identificador de la cuenta de MP que recibe el dinero por las ventas de esta caja. */
  user_id: string;
  fixed_amount: boolean;
  status: 'active' | 'inactive';
  /**
   * Identificador único del QR asociado a la caja.
   * Usado para QR dinámico (modo "dynamic" o "hybrid").
   */
  uuid?: string;
  /**
   * Objeto con las URLs del QR asociado a la caja.
   * Solo presente si se tiene integrada la solución de pago Código QR.
   */
  qr?: MpApiPosQr;
  date_created?: string;
  date_last_updated?: string;
}

// ─── Point Device (Terminal física) ──────────────────────────────────────────

/**
 * Modo de operación de la terminal Point.
 * - PDV: modo Punto de Venta. La terminal está integrada vía API y solo acepta tarjetas.
 * - STANDALONE: configuración por defecto. La terminal NO está integrada vía API.
 * - UNDEFINED: la configuración de la terminal no es reconocida por MP.
 */
export type MpApiDeviceOperatingMode = 'PDV' | 'STANDALONE' | 'UNDEFINED';

/**
 * Terminal física Point.
 * El formato del `id` es "TIPO__SERIAL", ej: "NEWLAND_N950__N950NCB801293324".
 * Los últimos caracteres del id coinciden con el serial que aparece en la etiqueta
 * trasera de la terminal física.
 */
export interface MpApiDevice {
  /**
   * Identificador único de la terminal.
   * Formato: "tipo de terminal + '__' + serial de la terminal".
   * Ej: "NEWLAND_N950__N950NCB801293324".
   */
  id: string;
  /** Identificador de la caja a la que está asociada la terminal. */
  pos_id: string;
  /** Identificador de la sucursal a la que está asociada la terminal. */
  store_id: string;
  /** Identificador externo de la caja asignado por el integrador. */
  external_pos_id?: string;
  /** Modo de operación actual de la terminal. */
  operating_mode: MpApiDeviceOperatingMode;
}

/**
 * Respuesta completa del endpoint GET /terminals/v1/list.
 * Acepta query params opcionales `store_id` y `pos_id` para filtrar.
 */
export interface MpApiDeviceListResponse {
  data: {
    terminals: MpApiDevice[];
  };
  paging: {
    total: number;
    offset: number;
    limit: number;
  };
}
