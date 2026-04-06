# Stock — Estructura y Flujos

## Estructura base

```
products → product_presentations (auto_stock_calc: bool)
        → lots (product_id, product_presentation_id?)
             → stock (quantity en unidad base)
```

- El stock **siempre se almacena en unidad base** (`bulk_quantity_equivalence = 1`).
- Las cantidades por presentación se calculan al vuelo: `stock.quantity / bulk_quantity_equivalence`.

---

## Flujo 1 — Auto cálculo (presentaciones compartidas)

`product_presentations.auto_stock_calc = true`

El lote pertenece al **producto**. Todas las presentaciones del producto consumen del mismo stock.

```
Lote [naranja, 400kg]
  └── stock: 400
        ├── Presentación "kg"    → 400 / 1   = 400 unidades
        ├── Presentación "bolsa" → 400 / 10  = 40 unidades
        └── Presentación "cajón" → 400 / 200 = 2 unidades
```

`lots.product_presentation_id = NULL`

---

## Flujo 2 — Transformación completa (producto distinto)

El lote origen se consume y genera lotes nuevos de **otro producto**.

```
Lote [naranja, 400kg] → transformations + transformation_items → Lote [jugo de naranja, 200L]
```

- Trazabilidad completa vía `transformation_items` y `lot_traces`.
- El lote derivado apunta al nuevo `product_id`.
- `lots.product_presentation_id = NULL` en ambos lotes.

---

## Flujo 3 — Transformación de presentación (mismo producto, presentación derivada)

`product_presentations.auto_stock_calc = false`

El lote origen se consume parcialmente y genera un lote nuevo del **mismo producto** pero en una **presentación específica** que requiere trabajo previo (ej: filetear, porcionar).

```
Lote [naranja a granel, 400kg] → Lote [naranja fileteada, 50 bandejas]
```

- El lote derivado tiene `lots.product_presentation_id` asignado (excepción justificada).
- La trazabilidad del origen queda en `transformation_items`.
- El sistema sabe que esta presentación **no comparte stock automáticamente** por `auto_stock_calc = false`.

---

## Regla de lectura en POS

| `auto_stock_calc` | Fuente del stock |
|---|---|
| `true` | JOIN por `lots.product_id` → calcula por presentación |
| `false` | JOIN por `lots.product_presentation_id` → lote propio |

---

## Nota de diseño

`lots.product_presentation_id` es técnicamente una impureza (asociación polimórfica condicional), pero es pragmáticamente aceptable porque:
- Solo se popula en el Flujo 3.
- El flujo que lo escribe (transformación) es el único responsable.
- Eliminarlo requeriría un JOIN más costoso contra `transformation_items` en cada lectura del POS.
