# MP Integration — TODOs

## ① Asociar terminales a ubicaciones

**Problema:** La tabla `terminals` no tiene `location_id`. Actualmente `MpLocationSection` selecciona una location y muestra _todas_ las terminales de la organización, sin filtrar por punto de venta.

**Solución:**

```sql
ALTER TABLE public.terminals
  ADD COLUMN IF NOT EXISTS location_id integer REFERENCES public.locations(location_id);
```

Luego actualizar `getTerminals` para agregar variante que filtre por `location_id`, y actualizar `MpLocationSection` para usarla.

---

## ② Coordenadas geográficas en sucursal (wizard)

El wizard envía `latitude`/`longitude` desde `useGeolocation()`. Si el browser no las provee cae a `0, 0`. Pendiente:

- Guardar `latitude`/`longitude` en la tabla `locations` (migración 2026-03-13 ya los agrega)
- Pre-llenarlas en el wizard desde la location seleccionada y enviarlas a MP

---

## ③ Ciudades por provincia (wizard)

`listCities(stateId)` solo tiene ciudades de Córdoba (`AR-X`) hardcodeadas. Opciones:

- Completar `CITIES_BY_STATE` en `src/service/mercadoPago.ts` con todas las provincias
- Usar API geográfica externa (GeoNames, Argentina Geodata)
- Dejar ciudad como texto libre (MP devuelve la lista de valores válidos en el error)
