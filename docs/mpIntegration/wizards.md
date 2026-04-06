# MercadoPago — Wizard de Configuración

El wizard es un único componente (`MpWizardDialog`) que cubre tanto QR como POINT. Se abre desde el árbol de organización (`OrgNodeGraph`) al hacer click en el ícono de MP de cualquier terminal.

---

## Punto de entrada

**Mi Organización → card de la terminal → ícono de MP**

- Si la terminal no tiene ninguna config → abre wizard en paso 1 (tipo)
- Si la terminal tiene una config POINT incompleta (tiene `mp_pos_id` pero no `mp_point_device_id`) → salta directamente al paso de vinculación del device
- Si la terminal tiene config completa → el ícono muestra un punto verde (QR) o un warning ámbar (POINT sin postnet)

---

## Pasos del wizard

### QR
```
Tipo → Credenciales → Sucursal + Caja → Listo
```

### POINT
```
Tipo → Credenciales → Sucursal + Caja → Terminal Point → Listo
```

La barra de progreso superior muestra el paso actual y el total (`X / Y`). El tutorial de credenciales tiene su propia sub-barra de progreso.

---

## Paso 1 — Tipo de integración

Dos opciones:

| Opción | Descripción |
|---|---|
| **QR** | Cobro por QR del mostrador o pantalla |
| **POINT** | Postnet físico + QR incluido. Requiere dispositivo físico de MP. |

---

## Paso 2 — Credenciales

Al entrar a este paso el wizard busca en `integration_credentials` si ya existen credenciales del mismo tipo (QR o POINT) para esta location.

### Sub-estados de este paso

```
checking
  ├─ credentials encontradas → existing_creds
  └─ no encontradas → choice
                          ├─ "Ya tengo el token" → input
                          └─ "No tengo el token" → tutorial (2 pasos) → input
```

#### `existing_creds` — Reutilizar credencial existente

Muestra las credenciales del mismo tipo con badges:
- **En uso** — si ya hay un `mp_pos_config` que la usa (muestra qué terminales)
- **Sin usar** — si no hay config asociada

Al hacer click en **Reutilizar**:
- Si la credencial tiene un `mp_pos_config` completo del mismo tipo → `addTerminalToPosConfig` directo → **done** (integración inmediata)
- Si tiene un POINT con `mp_pos_id` pero sin `mp_point_device_id` → carga secrets y salta a paso 4 (point device)
- Si no tiene ninguna config completa → carga secrets y continúa al paso 3 (store + caja)

Botón **"Agregar nueva credencial"** → va a `choice`.

#### `choice` — Elegir cómo obtener el token

| Opción | Acción |
|---|---|
| Ya tengo el token | Va a `input` |
| No tengo el token | Va a `tutorial` |

#### `tutorial` — 2 pasos secuenciales

Cada paso tiene su propia imagen placeholder y barra de sub-progreso:

1. **Ingresá al portal de desarrolladores** — link a `mercadopago.com.ar/developers/es`
2. **Iniciá sesión con tu cuenta de MP** — instrucción de login

Al terminar el tutorial → `input`.

#### `input` — Ingresar Access Token

Campo de contraseña para el `APP_USR-...` token.

**Al validar:** `GET /users/me` → verifica que el token sea válido → guarda credencial en `integration_credentials` vía RPC `upsert_integration_credential` con `p_type: "QR" | "POINT"`.

---

## Paso 3 — Sucursal + Caja

### Si la location ya tiene `mp_store_id`

Muestra "Sucursal existente — ID: {id}" y crea directamente la caja.

### Si no tiene sucursal

Formulario:
```
Nombre *         [ location.name — pre-llenado ]
Calle *          [                             ]
Número           [                             ]
Provincia *      [ Select — provincias AR      ]
Ciudad *         [ Select — ciudades           ]
```

**API:** `POST /users/{user_id}/stores`

Coordenadas hardcodeadas: `lat: -31.42417340411384, lng: -64.18580539004192`

El `mp_store_id` resultante se guarda en `locations` (tabla) vía `updateLocationMpStore`.

### Crear caja

**API:** `POST /pos`

```json
{
  "name": "Caja - {terminal.name}",
  "fixed_amount": false,
  "store_id": "{mp_store_id}",
  "external_store_id": "{mp_store_external_id}",
  "external_id": "PCP{Date.now()}",
  "category": 621102
}
```

> **Retry automático:** si falla con `non_existent_external_store_id`, reintenta con backoff 2s → 4s → 6s.

La respuesta incluye `uuid` (mp_qr_uuid) y `qr.image` (mp_qr_image_url) — el QR del mostrador se genera automáticamente.

Al terminar: `upsertMpPosConfig` → guarda en `mp_pos_config` + `mp_pos_config_terminals`.

---

## Paso 4 (POINT) — Vincular Terminal Point

### Sub-estado: instrucciones

```
1. Encendé la terminal Point
2. Seleccioná "Soy responsable del negocio"
3. Abrí la app de Mercado Pago en tu celular
4. Tocá el ícono QR en la barra inferior
5. Escaneá el QR que muestra la terminal
6. Seleccioná la sucursal y la caja en la terminal
```

Botón **"Ya la vinculé →"** → llama `listMpPointDevices` → `GET /terminals/v1/list` (sin filtro de store).

### Sub-estado: selección del device

Lista todos los devices de la cuenta con su `operating_mode` actual.

- Device ya en modo `PDV` → "Ya está en modo PDV — Continuar" (sin PATCH)
- Device en otro modo → "Activar modo PDV" → `PATCH /terminals/v1/setup`

```json
{ "terminals": [{ "id": "{deviceId}", "operating_mode": "PDV" }] }
```

Si no se encuentran devices → botón "Volver a intentar" que regresa a instrucciones.

Al confirmar: `upsertMpPosConfig(..., existingPosConfigId)` actualiza solo `mp_point_device_id`.

---

## Paso 5 — Listo

Muestra check verde + nombre de la terminal. Si hay QR image URL, muestra el QR con botón "Imprimir QR del mostrador".

---

## Flujos de pago (post-configuración)

### QR del Mostrador — modo híbrido

```
Cajero arma orden → "Pagar MP"
  → POST /v1/orders { type: "qr", mode: "hybrid", external_pos_id }
  → polling GET /v1/orders/{id} cada 2.5s
  → cliente escanea QR físico → status: "processed"
```

### QR en Pantalla — modo dinámico

```
Cajero selecciona "QR en pantalla"
  → POST /v1/orders { type: "qr", mode: "dynamic", external_pos_id }
  → app renderiza qr_data como imagen 280×280
  → polling hasta status: "processed"
```

### Terminal Point

```
Cajero selecciona "Terminal Point"
  → POST /v1/orders { type: "point", config.point.terminal_id }
  → terminal muestra el monto automáticamente
  → cliente pasa tarjeta/NFC
  → polling hasta status: "processed"
```

**Monto mínimo QR:** $15.00 ARS. Point no tiene mínimo.
**Expiración:** 10 minutos (`PT10M`).

---

## Funciones en `src/service/mercadoPago.ts`

| Función | Endpoint | Uso |
|---|---|---|
| `validateMpToken(token)` | `GET /users/me` | Validar token al ingresarlo |
| `createMpStore(params)` | `POST /users/{uid}/stores` | Crear sucursal |
| `editMpStore(id, params)` | `PUT /users/{uid}/stores/{id}` | Editar sucursal (MpContainer) |
| `deleteMpStore(id)` | `DELETE /users/{uid}/stores/{id}` | Eliminar sucursal (MpContainer) |
| `createMpPos(params)` | `POST /pos` | Crear caja |
| `editMpPos(id, params)` | `PUT /pos/{id}` | Editar caja (MpContainer) |
| `deleteMpPos(id)` | `DELETE /pos/{id}` | Eliminar caja (MpContainer) |
| `listMpPointDevices()` | `GET /terminals/v1/list` | Listar devices (wizard + MpContainer) |
| `activateMpPointPDV(id)` | `PATCH /terminals/v1/setup` | Activar modo PDV |
| `setMpPointMode(id, mode)` | `PATCH /terminals/v1/setup` | Cambiar modo (MpContainer) |
| `loadQRMostrador(...)` | `POST /v1/orders` mode `hybrid` | Cobro QR mostrador |
| `createQROrder(...)` | `POST /v1/orders` mode `dynamic` | Cobro QR pantalla |
| `createPointIntent(...)` | `POST /v1/orders` type `point` | Cobro Point |
| `checkQROrder(id)` / `checkPointIntent(id)` | `GET /v1/orders/{id}` | Polling estado |
| `cancelQROrder(id)` / `cancelPointIntent(id)` | `POST /v1/orders/{id}/cancel` | Cancelar |
