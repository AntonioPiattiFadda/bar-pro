# Plan: Migrar campos MP de mp_pos_config a terminals

## Contexto

Hoy tenemos una tabla `mp_pos_config` que guarda la configuración de MercadoPago por terminal (caja QR, Point device). Esta tabla duplica datos que ya existen en MP y genera complejidad innecesaria (join con `mp_pos_config_terminals`, wizard de setup, etc.).

Ya migramos `mp_point_device_id` directamente a `terminals`. La idea es hacer lo mismo con los campos QR.

## Propuesta

Mover todos los campos de integración MP a la tabla `terminals`:

```sql
ALTER TABLE terminals
  ADD COLUMN mp_pos_id          text,
  ADD COLUMN mp_pos_external_id text,
  ADD COLUMN mp_qr_uuid         text,
  ADD COLUMN mp_qr_image_url    text;
-- mp_point_device_id ya existe
```

## Por qué

- **Una sola fuente de verdad**: toda la config de una terminal está en `terminals`.
- **Sin duplicación**: `mp_pos_config` repite datos de la API de MP que pueden desincronizarse.
- **Sin joins**: `getMpPosConfigForTerminal` hace un join con `mp_pos_config_terminals`; con este cambio solo se necesita `getTerminalById`.
- **Simplicidad**: el wizard de QR solo tiene que escribir en `terminals`, igual que ya hace el wizard de Point.

## Qué hay que hacer

### DB
- [ ] Migración SQL (ver arriba)
- [ ] Evaluar si `mp_pos_config` y `mp_pos_config_terminals` pueden deprecarse o eliminarse

### Types
- [ ] Agregar campos a `src/types/terminals.tsx`:
  ```ts
  mp_pos_id: string | null;
  mp_pos_external_id: string | null;
  mp_qr_uuid: string | null;
  mp_qr_image_url: string | null;
  ```

### Context (`MpCredentialsContext`)
- [ ] Eliminar `getMpPosConfigForTerminal` y `getPosConfig` state
- [ ] Derivar `qrConfig` y `availableModes` directamente del `freshTerminal` que ya se fetchea con `getTerminalById`
- [ ] `availableModes.qr = !!terminal.mp_pos_id`
- [ ] `availableModes.qrMostrador = !!(terminal.mp_qr_uuid && terminal.mp_qr_image_url)`
- [ ] El config enviado al main process se arma desde el terminal completo

### Main process (`mercadoPagoManager`)
- [ ] `createQROrder` y `loadQRMostrador` ya usan `mpPosConfig.mp_pos_external_id` — sin cambios si el objeto mergeado tiene ese campo

### Wizard QR
- [ ] El último paso del wizard QR escribe en `terminals` (igual que Point con `updateTerminalMpPointDevice`)
- [ ] Agregar `updateTerminalMpQrConfig(terminalId, { mp_pos_id, mp_pos_external_id, mp_qr_uuid, mp_qr_image_url })` en `src/service/terminals.tsx`

### Cleanup
- [ ] Eliminar o deprecar `src/service/mpPosConfig.ts`
- [ ] Eliminar `mp_pos_config_id` y referencias de `MpPosConfig` type del context

## Estado actual

- `mp_point_device_id` ya está en `terminals` ✓
- `MpCredentialsContext` ya fetchea el terminal completo con `getTerminalById` en `refresh()` ✓
- Falta: migrar los 4 campos QR y actualizar context/wizard
