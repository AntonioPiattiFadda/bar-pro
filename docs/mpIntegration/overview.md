# MercadoPago — Integración PediClick

## Documentos relacionados

| Documento | Contenido |
|---|---|
| **Este archivo** | Overview, arquitectura, archivos del codebase |
| [wizards.md](./wizards.md) | Wizard de configuración (QR y POINT) — pasos y flujos |
| [SUPABASE_INTEGRATION_DATA.md](./SUPABASE_INTEGRATION_DATA.md) | Schema SQL, RPCs, RLS |
| [POS_MP_INTEGRATION.md](./POS_MP_INTEGRATION.md) | Cómo el POS sabe si tiene integración activa |
| [test-users.md](./test-users.md) | Usuarios de prueba para sandbox |
| [TODO.md](./TODO.md) | Pendientes técnicos |

---

## Modos de pago disponibles

| Modo | Tipo | Descripción |
|---|---|---|
| **QR del Mostrador** | QR | QR físico impreso en el local, se precarga con el monto antes de cada cobro |
| **QR en Pantalla** | QR | QR dinámico por orden, se muestra en pantalla al cliente |
| **Terminal Point** | POINT | Postnet físico — el cliente pasa tarjeta/NFC |

> **POINT incluye QR.** Al completar el wizard POINT, los tres modos quedan disponibles. QR del mostrador y QR en pantalla usan la misma sucursal/caja del wizard.

---

## Arquitectura

```
MP Developers
  └── 1 app → access_token + user_id  (credencial por location + tipo)

Cuenta MP del comercio
  └── Store (sucursal)               ← creado en wizard, guardado en locations.mp_store_id
        └── POS (caja)               ← creado en wizard
              ├── QR físico del mostrador  (mp_qr_image_url — automático al crear POS)
              └── Terminal Point (opcional) → mp_point_device_id

PediClick — Supabase
  ├── locations
  │     ├── mp_store_id              ← ID de la sucursal en MP
  │     └── mp_store_external_id
  ├── integration_credentials        ← access_token + user_id encriptado (por location + type)
  │     ├── location_id
  │     ├── provider: "MERCADOPAGO"
  │     └── type: "QR" | "POINT"
  ├── mp_pos_config                  ← config de una caja (N terminales pueden compartirla)
  │     ├── mp_credential_id  → integration_credentials
  │     ├── type: "QR" | "POINT"
  │     ├── mp_pos_id, mp_pos_external_id
  │     ├── mp_qr_uuid, mp_qr_image_url
  │     └── mp_point_device_id (null si no tiene Point físico)
  └── mp_pos_config_terminals        ← join table: qué terminales usa cada pos_config
        ├── mp_pos_config_id
        └── terminal_id
```

### Credenciales por location y tipo

Una misma location puede tener hasta dos `integration_credentials` activas:
- Una de tipo `QR`
- Una de tipo `POINT`

Esto permite tener diferentes tokens o reutilizar el mismo según el caso. El wizard detecta si ya existe una credencial del tipo seleccionado y ofrece reutilizarla.

### mp_pos_config — muchos terminales, una sola caja

Un `mp_pos_config` puede estar asociado a múltiples terminales (join table `mp_pos_config_terminals`). Si dos terminales del mismo local cobran con el mismo QR, comparten un solo `mp_pos_config`.

---

## Proxy CORS

El browser no puede llamar directamente a `api.mercadopago.com`. Todas las llamadas pasan por una Supabase Edge Function:

```
Browser → mpFetch(path)
  headers:
    x-mp-token: {access_token}
    x-mp-path: /users/{user_id}/stores
    Authorization: Bearer {supabase_jwt}
  └── Supabase Edge Function (mp-proxy)
        └── fetch(`https://api.mercadopago.com${path}`, { Authorization: Bearer {access_token} })
              └── respuesta → browser
```

El JWT de Supabase es obligatorio — la Edge Function rechaza requests sin él.

---

## Archivos del codebase

| Archivo | Responsabilidad |
|---|---|
| `src/service/mercadoPago.ts` | Todas las llamadas a la API de MP vía proxy |
| `src/service/integrationCredentials.ts` | CRUD de `integration_credentials` en Supabase |
| `src/service/mpPosConfig.ts` | CRUD de `mp_pos_config` en Supabase |
| `src/service/locations.ts` | `updateLocationMpStore` — guarda mp_store_id en la location |
| `supabase/functions/mp-proxy/index.ts` | Edge Function — proxy CORS hacia MP API |
| `src/types/integrations/mercadoPago.ts` | `MpPosConfig`, `MpPosConfigFormData`, `MpCredentials`, etc. |
| `src/types/integrations/integrationCredentials.ts` | `IntegrationCredential`, `IntegrationType` |
| `src/components/admin/organization/MpWizardDialog.tsx` | Wizard completo (QR + POINT) |
| `src/components/admin/organization/OrgNodeGraph.tsx` | Árbol de org — abre el wizard desde cada terminal |
| `src/pages/admin/locations/components/MpContainer.tsx` | Panel debug — fetcha stores, cajas y devices de MP |
| `src/pages/admin/locations/components/MpIntegrationView.tsx` | Vista del panel debug con edit/delete |

---

## Resultado final tras completar el wizard

### Wizard QR

| Campo | Dónde se guarda |
|---|---|
| `mp_store_id` | `locations.mp_store_id` |
| `mp_store_external_id` | `locations.mp_store_external_id` |
| `mp_pos_id` | `mp_pos_config.mp_pos_id` |
| `mp_pos_external_id` | `mp_pos_config.mp_pos_external_id` |
| `mp_qr_uuid` | `mp_pos_config.mp_qr_uuid` |
| `mp_qr_image_url` | `mp_pos_config.mp_qr_image_url` |
| `mp_credential_id` | `mp_pos_config.mp_credential_id` |
| `type` | `mp_pos_config.name` = `"QR"` |

### Wizard POINT (además de lo anterior)

| Campo | Dónde se guarda |
|---|---|
| `mp_point_device_id` | `mp_pos_config.mp_point_device_id` |
| `type` | `mp_pos_config.name` = `"POINT"` |
