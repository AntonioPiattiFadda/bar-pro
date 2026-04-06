# Flujo de Registro de Merma

## Qué es una merma

Una merma es una pérdida de stock que no corresponde a una venta ni a una transferencia. Se registra manualmente desde el header de la app (menú Registros → Registrar merma).

---

## UI del modal

1. **Envase** — selector de producto + presentación (`ProductPresentationComboSelector`). Al seleccionar se cargan los lotes del producto.
2. **Tabla de lotes** — muestra todos los lotes con stock disponible en la ubicación actual. El usuario puede ingresar la cantidad a mermar en cada fila.
   - Columnas: Lote (fecha de creación) | Disponible (unidades de presentación) | Seleccionar (rellena el disponible) | Cantidad ({presentationName})
   - Se puede mermar de múltiples lotes en una sola operación.
3. **Botón "Registrar merma"** — habilitado si al menos un lote tiene cantidad > 0.

---

## Lógica de cantidades

- Las cantidades en la tabla son en **unidades de presentación** (lo que ve el cliente).
- Internamente se convierte a **unidades base** usando `bulk_quantity_equivalence` (bqe):
  - `qty_in_base_units = quantity × bqe`
  - Si `bqe` es null se trata como 1 (sin conversión).

---

## Backend: función RPC

```sql
public.create_stock_movement_waste(
  p_lot_id           bigint,
  p_stock_id         uuid,
  p_movement_type    movement_type,   -- siempre 'WASTE'
  p_quantity         numeric,         -- unidades de presentación
  p_qty_in_base_units numeric,        -- unidades base
  p_product_presentation_id bigint,
  p_from_location_id bigint,
  p_to_location_id   bigint,          -- null para merma
  p_should_notify_owner boolean,      -- false por defecto
  p_created_by       uuid,
  p_organization_id  uuid
)
```

La función llama internamente a:
- `public.update_stock_waste(p_stock_id, p_qty_in_base_units)` — descuenta del stock.
- `public.insert_stock_movement(...)` — registra el movimiento en el historial.

Se crea **un registro por lote**: si el usuario mermó 3 lotes, se hacen 3 llamadas RPC en paralelo (`Promise.all`).

---

## Servicio frontend (`createWasteStockMovement`)

```ts
// src/service/stockMovement.ts
export const createWasteStockMovement = async (
  formData: Omit<StockMovement, "stock_movement_id" | "organization_id">
) => {
  const organizationId = await getOrganizationId(); // obtenido internamente, no se pasa desde el componente
  await supabase.rpc("create_stock_movement_waste", { ...formData, p_organization_id: organizationId });
};
```

El `organization_id` se obtiene dentro del servicio (igual que `addDeliveryOrderItem`), no se pasa como prop desde el componente.

---

## Actualización de stock en pantalla

Después de registrar la merma, se invalida el query `["product-lots"]` en React Query:

```ts
queryClient.invalidateQueries({ queryKey: ['product-lots'] });
```

Esto provoca un refetch desde PowerSync (SQLite local) en todos los PricingPanels que tengan un producto seleccionado. Tanto el panel de pedidos en local (`inSiteOrders`) como el de delivery usan el mismo query key:

```ts
useQuery({
  queryKey: ["product-lots", productId, locationId],
  queryFn: () => getProductLotsByIdLocal(db, productId, locationId),
  staleTime: 0,
})
```

El resultado sobreescribe `selectedProduct.lots` antes de pasarlo al `SharedPricingPanel`, que lo usa para calcular el stock disponible.

---

## Flujo completo (resumen)

```
Usuario abre modal
  → selecciona Envase (producto + presentación)
  → tabla muestra lotes con stock disponible
  → ingresa cantidades por lote
  → click "Registrar merma"
    → Promise.all: un RPC por cada lote con cantidad > 0
    → backend descuenta stock + registra movimientos
    → invalidateQueries(["product-lots"])
    → PricingPanel refetcha lotes desde SQLite local
    → stock disponible se actualiza visualmente
```
