# MercadoPago Integration — Architecture

## Principio de diseño

**En nuestra DB solo guardamos IDs de MP. Toda la info (nombre, QR, estado) se fetchea de la API de MP al iniciar el POS.**

Esto simplifica las migraciones y evita datos stale. La fuente de verdad es siempre MP.

---

## Estructura de MP (según documentación oficial)

```
Cuenta MP (access_token + user_id)
  └── N Stores (sucursales)   →  1 por location
        └── N Cajas (POS)     →  1 por terminal por tipo
              ├── tipo QR     →  tiene QR image/uuid, se usa para cobros QR
              └── tipo POINT  →  tiene 1 device físico asociado, modo PDV
```

**Restricción de MP:** cada caja solo puede tener una terminal Point en modo PDV.
Si querés N devices Point, necesitás N cajas.

---

## Modelo de DB (simplificado)

```
integration_credentials
  ├── credential_id
  ├── org_id
  ├── location_id
  ├── access_token   (encriptado)
  └── mp_user_id

locations
  └── mp_store_id    (ID de la sucursal en MP — 1 por location)

mp_cajas
  ├── id
  ├── type: "QR" | "POINT"
  ├── credential_id  → integration_credentials
  ├── location_id    → locations
  ├── mp_pos_id      (ID de la caja en MP — lo único que guardamos)
  └── mp_point_device_id   (solo POINT: "NEWLAND_N950__N950NCB801293324")

terminals
  ├── mp_qr_caja_id    → mp_cajas (type=QR)   [nullable, compartible entre terminales]
  └── mp_point_caja_id → mp_cajas (type=POINT) [nullable]
```

**Lo que NO guardamos en DB:**
- Nombre de la caja (lo tiene MP)
- QR image URL (se fetchea de MP)
- QR uuid (se fetchea de MP)
- Estado de la caja
- Store name / dirección

---

## Credentials: ¿uno o varios por location?

Un `access_token` puede crear N cajas QR y POINT — no está atado a un tipo.
Se guarda **un credential por cuenta MP usada en el local**.
Un local típico tiene 1 credential. Solo tendría más si hay dos cuentas MP distintas operando en el mismo local (ej: dos dueños).

---

## QR: ¿se puede compartir entre terminales?

**Sí, para QR estático/mostrador.** Varias terminales pueden apuntar a la misma caja QR y mostrar el mismo código. El pago va a esa caja independientemente de qué terminal lo disparó.

**Para QR dinámico:** no es recomendable compartir — si dos terminales cargan órdenes simultáneamente a la misma caja se pisan.

---

## POINT: ¿se puede compartir entre terminales?

Según la doc de MP: **no**, cada caja solo admite 1 device en modo PDV.
Un device físico está atado a 1 caja.
En la práctica (pendiente confirmar con testing): el device puede aparecer listado en múltiples cajas si fue reasignado, pero solo está activo en la última.

---

## Flujo de inicio del POS

Al iniciar sesión en una terminal, el POS:
1. Lee `mp_qr_caja_id` y/o `mp_point_caja_id` de la terminal en DB
2. Si existen, fetchea de la API de MP:
   - `GET /pos/{mp_pos_id}` → obtiene QR image, uuid, estado
   - `GET /terminals/v1/list?pos_id={mp_pos_id}` → obtiene el device y su operating_mode
3. Muestra el estado de integración en el card de la terminal

---

## Wizard de integración (pasos)

### QR
1. **Credencial** — ingresar access_token, validar contra MP, guardar `integration_credentials`
2. **Sucursal** — crear store en MP si no existe para la location, guardar `mp_store_id` en location
3. **Caja QR** — crear POS en MP, guardar `mp_pos_id` en `mp_cajas`
4. **Asignar** — vincular la caja a una o más terminales

### POINT
1. **Credencial** — mismo que QR (puede reusar el mismo credential)
2. **Sucursal** — mismo que QR (puede reusar el mismo store)
3. **Caja POINT** — crear POS en MP, guardar `mp_pos_id` en `mp_cajas`
4. **Vincular device** — el user asocia el device físico escaneando QR desde la app MP, luego listamos devices y el user selecciona el correcto
5. **Activar PDV** — `PATCH /terminals/v1/setup` para poner el device en modo PDV
6. **Asignar** — vincular la caja a la terminal

---

## Reasignación rápida

Funcionalidad pendiente: desde el panel de administración poder:
- Ver qué cajas QR/POINT tiene cada terminal
- Asignar una caja existente a otra terminal (sharing para QR)
- Quitar la asignación de una terminal
- Ver si una caja está asignada a múltiples terminales
