# Extra Costs — Cambios requeridos en RPCs

## Estructura del objeto extra cost

Todos los RPCs reciben `p_extra_costs` como un array de objetos con esta forma:

```json
[
  {
    "extra_cost_preset_id": null,
    "extra_cost_name": "Flete",
    "cost_per_unit": 1.5
  },
  {
    "extra_cost_preset_id": 3,
    "extra_cost_name": "Mano de obra",
    "cost_per_unit": 0.8
  }
]
```

- `extra_cost_preset_id`: `bigint | null` — null si el usuario escribió el nombre libre
- `extra_cost_name`: `text` — nombre del costo (siempre presente aunque haya preset)
- `cost_per_unit`: `numeric` — costo por unidad base

---

## RPC: `add_stock`

**Nuevo parámetro:** `p_extra_costs jsonb` (array, default `'[]'`)

**Qué debe hacer:**
1. Insertar el lote normalmente
2. Con el `lot_id` recién creado, insertar en `lot_extra_costs` un row por cada elemento de `p_extra_costs`

```sql
-- Ejemplo de inserción dentro del RPC
INSERT INTO lot_extra_costs (lot_id, extra_cost_preset_id, extra_cost_name, cost_per_unit)
SELECT
  v_lot_id,
  (ec->>'extra_cost_preset_id')::bigint,
  ec->>'extra_cost_name',
  (ec->>'cost_per_unit')::numeric
FROM jsonb_array_elements(p_extra_costs) AS ec;
```

---

## RPC: `update_lot_costs` (nuevo — reemplaza UPDATE directo)

Antes el frontend hacía un `UPDATE lots SET ... WHERE lot_id = x` directo.
Ahora necesita un RPC para poder reemplazar los extra costs en la misma transacción.

**Parámetros:**
- `p_lot_id bigint`
- `p_lot jsonb` — campos a actualizar (`purchase_cost_per_unit`, `final_cost_per_unit`)
- `p_extra_costs jsonb` — array de extra costs (reemplaza todos los existentes)

**Qué debe hacer:**
1. `UPDATE lots SET ... WHERE lot_id = p_lot_id`
2. `DELETE FROM lot_extra_costs WHERE lot_id = p_lot_id`
3. Insertar los nuevos `p_extra_costs` con el mismo `lot_id`

```sql
-- 1. Actualizar lote
UPDATE lots
SET
  purchase_cost_per_unit = (p_lot->>'purchase_cost_per_unit')::numeric,
  final_cost_per_unit    = (p_lot->>'final_cost_per_unit')::numeric
WHERE lot_id = p_lot_id;

-- 2. Reemplazar extra costs
DELETE FROM lot_extra_costs WHERE lot_id = p_lot_id;

INSERT INTO lot_extra_costs (lot_id, extra_cost_preset_id, extra_cost_name, cost_per_unit)
SELECT
  p_lot_id,
  (ec->>'extra_cost_preset_id')::bigint,
  ec->>'extra_cost_name',
  (ec->>'cost_per_unit')::numeric
FROM jsonb_array_elements(p_extra_costs) AS ec;
```

---

## RPC: `create_transformation`

**Nuevo parámetro:** `p_extra_costs jsonb` (array, default `'[]'`)

**Qué debe hacer:**
1. Crear la transformación normalmente
2. Con el `transformation_id` recién creado, insertar en `transformation_extra_costs`

```sql
INSERT INTO transformation_extra_costs (transformation_id, extra_cost_preset_id, extra_cost_name, cost_per_unit)
SELECT
  v_transformation_id,
  (ec->>'extra_cost_preset_id')::bigint,
  ec->>'extra_cost_name',
  (ec->>'cost_per_unit')::numeric
FROM jsonb_array_elements(p_extra_costs) AS ec;
```

---

## Campos que llegan en el lote / transformation_data

### Lot (`p_lot`)
| Campo | Tipo | Descripción |
|---|---|---|
| `purchase_cost_per_unit` | numeric | Costo de compra por unidad (siempre presente) |
| `final_cost_per_unit` | numeric | Sumatoria de todos los extra costs por unidad |

Los campos `*_per_bulk`, `*_total`, `download_*`, `delivery_*`, `extra_cost_*` **ya no se envían** — fueron eliminados del tipo.

### Transformation (`p_transformation_data`)
| Campo | Tipo | Descripción |
|---|---|---|
| `transformation_cost` | numeric | Sumatoria de todos los extra costs totales |
