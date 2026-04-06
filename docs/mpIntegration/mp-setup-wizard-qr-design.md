# MP Setup Wizard — Conexión QR

**Fecha:** 2026-03-13
**Estado:** ✅ Implementado (`src/pages/integrations/components/mercadopago/MpSetupWizard.tsx` con `mode="qr"`)

---

## Objetivo

Guiar al usuario paso a paso para crear y vincular una sucursal y caja de Mercado Pago al terminal, generando el QR de mostrador que luego se usa en el flujo de cobro.

---

## Punto de entrada

Se abre desde el botón **"Setup asistido"** en la sección "QR de cobro" de `MpTerminalCard`.

```
MpTerminalCard
  └── Sección "QR de cobro"
        ├── [✏ Editar]          ← MpPosDialog (manual)
        └── [⚡ Setup asistido]  ← MpSetupWizard mode="qr"
```

---

## Pasos del wizard

```
① Sucursal  →  ② Caja  →  ③ Listo
```

El paso de "Cuenta MP" se saltea porque las credenciales ya están cargadas en el proceso principal al iniciar el componente (`MpIntegration` las fetches y las setea via `setCredentials`).

Cada paso tiene estados: `idle | loading | done | error`. Una vez completado queda marcado ✅ y avanza al siguiente. No se puede retroceder (evita inconsistencias con datos ya creados en MP).

---

## Estado interno

```ts
{
  storeId: string           // paso 1
  storeExternalId: string   // paso 1
  posId: string             // paso 2
  posExternalId: string     // paso 2
  qrUuid: string            // paso 2
  qrImageUrl: string        // paso 2
}
```

Al finalizar el paso ④ llama `upsertMpPosConfig` con todo y cierra el wizard.

---

## UI de cada paso

### Paso 1 — Sucursal

```
Nombre del local *   [                        ]  ← pre-llenado desde location.name
Dirección *          [                        ]  ← pre-llenado desde location.street_name
Número (opcional)    [                        ]
Provincia *          [ Select con provincias AR ]
Ciudad *             [ Select con ciudades de la provincia ]
```

- Coordenadas obtenidas automáticamente via `useGeolocation()` (no son campos visibles)
- `external_id` generado: `"PCS{Date.now()}"`, invisible
- Botón **"Crear sucursal en MP"** → spinner → ✅ "Sucursal creada — ID: {id}"

> **Datos geográficos:** provincias hardcodeadas en `mercadoPagoManager.ts`. Ciudades: solo Córdoba (`AR-X`) tiene datos completos.

### Paso 2 — Caja

```
Nombre de la caja *  [ Caja - {terminal.name} ]  ← pre-llenado
```

- Un solo campo visible; `store_id`, `external_store_id`, `category` se arman automáticamente
- `external_id` generado: `"PCP{Date.now()}"`, invisible
- `category: 621102` (MCC almacenes/tiendas minoristas)
- Botón **"Crear caja en MP"** → spinner → ✅ muestra preview del QR (120×120 px)

> **Retry automático:** MP tarda en indexar el `external_store_id` recién creado. El wizard reintenta con backoff 2s → 4s → 6s si falla con `non_existent_external_store_id`.

### Paso 3 — Listo

```
          ✅ ¡Todo configurado!

     [imagen QR 200×200 del mostrador]

        Guardando configuración...  / ✅ Configuración guardada

     [ Imprimir QR ]    [ Cerrar ]
```

- `upsertMpPosConfig` se llama automáticamente al entrar al paso con todos los datos acumulados
- "Imprimir QR": abre `qr_image_url` en nueva pestaña (`window.open`)

---

## IPC / preload involucrados

| Handler IPC | preload (`window.mercadoPago`) | Propósito |
|---|---|---|
| `mp:validate-token` | `validateToken(accessToken)` | Valida token y obtiene user_id |
| `mp:create-store` | `createStore(params)` | Crea sucursal en MP |
| `mp:create-pos` | `createPos(params)` | Crea caja en MP, devuelve QR uuid + imagen |
| `mp:list-states` | `listStates()` | Lista provincias AR (hardcodeado) |
| `mp:list-cities` | `listCities(stateId)` | Lista ciudades por provincia |

---

## Funciones en `mercadoPagoManager.ts`

```ts
validateMpToken(accessToken): Promise<{ user_id: string } | { error: string }>
// GET /users/me

createMpStore(params: {
  name, street_name, street_number, city_name, state_name,
  latitude, longitude, external_id  // "PCS{Date.now()}"
}): Promise<{ store_id: string; store_external_id: string } | { error: string }>
// POST /users/{user_id}/stores

createMpPos(params: {
  name, store_id, external_store_id,
  external_id,  // "PCP{Date.now()}"
  category      // 621102
}): Promise<{
  pos_id: string; pos_external_id: string;
  qr_uuid: string | null; qr_image_url: string | null;
} | { error: string }>
// POST /pos  (con retry automático)
```

---

## Persistencia al finalizar

`upsertMpPosConfig(terminalId, locationId, formData)` → RPC `upsert_mp_pos_config` en Supabase

Guarda en `mp_pos_config`:
- `mp_store_id`, `mp_store_external_id`
- `mp_pos_id`, `mp_pos_external_id`
- `mp_qr_uuid`, `mp_qr_image_url`

---

## Uso en el flujo de cobro

Al abrir sesión (`SetupSession.tsx`), se carga el POS config del terminal en el proceso principal via `window.mercadoPago.setPosConfig(config)`. A partir de ahí:

- `loadQRMostrador(items, amount, ref)` → usa `mpPosConfig.mp_pos_external_id` para crear la orden en `/v1/orders` con `mode: "hybrid"` — actualiza el QR físico del mostrador y devuelve QR dinámico de respaldo
- `createQROrder(items, amount, ref)` → igual pero con `mode: "dynamic"` — solo QR en pantalla
- `getQRImageUrl()` → devuelve `mpPosConfig.mp_qr_image_url` (imagen estática del QR configurado)

---

## Notas

- **Una sola config por terminal:** `UNIQUE(terminal_id)` en `mp_pos_config`. El wizard hace upsert.
- **`lat/lng`:** si `useGeolocation()` no devuelve datos, se envía `0, 0`. MP acepta la creación igual.
- Para reconfigurar, se ejecuta el wizard de nuevo o se usa `MpPosDialog` manual.
