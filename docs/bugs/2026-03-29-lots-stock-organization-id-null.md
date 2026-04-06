# Bug: Lots y Stocks no se sincronizan por organization_id null

**Fecha:** 2026-03-29
**Severidad:** Alta — impide mostrar stock y lotes en el POS
**Área:** Backend / Supabase data integrity

---

## Síntoma

En el POS desktop, al seleccionar una presentación de producto, el panel de precios muestra stock 0 y sin lotes disponibles, aunque en Supabase existen registros activos con stock real.

## Causa raíz

Los registros de las tablas `lots` y `stock` tienen `organization_id = NULL`.

PowerSync sincroniza registros al cliente **filtrando por `organization_id`** del usuario autenticado. Cualquier registro con `organization_id = NULL` **no se incluye en el bucket de sync** y nunca llega a la SQLite local del cliente.

Como resultado, la base de datos local no contiene esos lots ni esos stocks, y todas las queries del POS devuelven vacío.

## Evidencia

Lots afectados (product_id = 1):

| lot_id | is_sold_out | is_finished | organization_id |
|--------|-------------|-------------|-----------------|
| 7      | false       | false       | **null**        |
| 8      | false       | false       | **null**        |
| 9      | false       | false       | **null**        |

Stocks afectados:

| stock_id (parcial) | lot_id | location_id | quantity | organization_id |
|--------------------|--------|-------------|----------|-----------------|
| 098e5014...        | 7      | 34          | 0        | **null**        |
| 20570c08...        | 8      | 35          | 0        | **null**        |
| 42b77061...        | 8      | 33          | 0        | **null**        |
| b5b88181...        | 9      | 36          | 160      | **null**        |
| fcba240b...        | 8      | 34          | 160      | **null**        |

## Fix requerido

Setear `organization_id` correcto en Supabase para todos los `lots` y `stock` que lo tengan en NULL:

```sql
-- Ejemplo: reemplazar 'uuid-de-la-org' con el organization_id real
UPDATE lots
SET organization_id = 'uuid-de-la-org'
WHERE organization_id IS NULL;

UPDATE stock
SET organization_id = 'uuid-de-la-org'
WHERE organization_id IS NULL;
```

Además, verificar que el proceso de **creación de lots** (carga de stock) siempre propague el `organization_id` desde el producto o desde el contexto del usuario autenticado, para que esto no vuelva a ocurrir.

## Prevención

- Agregar constraint `NOT NULL` + FK a `organization_id` en las tablas `lots` y `stock` en Supabase.
- O agregar una validación en el backend/trigger que rechace inserts sin `organization_id`.
