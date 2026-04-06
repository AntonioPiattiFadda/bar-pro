# Return Item Flow — Delivery Orders

Flujo de devolución por ítem en pedidos de delivery. Permite registrar distintas acciones cuando un cliente devuelve un producto entregado.

---

## Activación

El flujo se activa desde el cart de un pedido de delivery (`DeliveryCart`). Cada ítem muestra un botón ↩ cuando el pedido cumple la condición `isReturnable`:

```ts
const isReturnable = order.payment_status === "PAID" || ["DELIVERING", "DELIVERED"].includes(order.order_status);
```

El botón no se muestra para ítems con status `CANCELLED`, `PENDING_RETURN` o `RETURNED`.

---

## Acciones disponibles

| Acción | Label | Efecto en stock | Reembolso |
|---|---|---|---|
| `PENDING` | Dejar pendiente | Ninguno | No — queda pendiente |
| `WASTE` | Mermar | `stock_movement` tipo `WASTE` | Sí — `payment` OUT |
| `RETURN` | Devolver al stock | `stock_movement` tipo `RETURN` (suma al stock) | Sí — `payment` OUT |
| `EXCHANGE` | Intercambiar lote | `stock_movement` tipo `RETURN` en lote viejo + nuevo `order_item` con lote nuevo | No |

---

## Componente: `ReturnItemDialog`

**Archivo:** `src/pages/deliveryOrders/components/ReturnItemDialog.tsx`

### Props

```ts
interface ReturnItemDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item: ReturnableItem | null;
}

interface ReturnableItem {
  orderItemId: string;
  productName: string;
  productId: number;
  locationId: number;
  lotId: number | null;
  total: number;
}
```

### Comportamiento

- Muestra 4 cards de acción. Al seleccionar una, el card se resalta.
- **EXCHANGE:** expande un selector de lotes debajo del card. Los lotes se fetchean de forma lazy (solo cuando se selecciona EXCHANGE) usando `getLotsForProductLocal`, filtrando el lote actual del ítem. Si no hay otros lotes disponibles, el card se deshabilita automáticamente.
- **WASTE / RETURN:** muestra un selector de método de reembolso (excluye `OVERPAYMENT`).
- Textarea de observación siempre visible, siempre opcional.
- Botón "Confirmar" deshabilitado hasta que se cumplan las validaciones:
  - Acción seleccionada
  - Lote elegido (si EXCHANGE)
  - Método de reembolso elegido (si WASTE o RETURN)

---

## Service: `returnOrderItem`

**Archivo:** `src/service/deliveryOrderItems.tsx`

```ts
export async function returnOrderItem(params: {
  orderItemId: string;
  returnType: 'PENDING' | 'WASTE' | 'RETURN' | 'EXCHANGE';
  lotIdNew?: number;
  observation?: string;
  paymentMethod?: PaymentMethod;
}): Promise<void>
```

Llama al RPC `return_order_item` en Supabase con los parámetros:

| Param RPC | Fuente |
|---|---|
| `p_order_item_id` | `orderItemId` |
| `p_return_type` | `returnType` |
| `p_lot_id_new` | `lotIdNew ?? null` |
| `p_observation` | `observation ?? null` |
| `p_payment_method` | `paymentMethod ?? null` |

---

## RPC Supabase: `return_order_item`

Operación atómica. Efectos según `p_return_type`:

### PENDING
- `order_items.status = 'PENDING_RETURN'`

### WASTE
- `order_items.status = 'RETURNED'`
- Inserta `stock_movement` con `movement_type = 'WASTE'` en el lote original
- Inserta `payment` con `payment_direction = 'OUT'`, `payment_type = 'ORDER_RETURN'`, `amount = item.total`

### RETURN
- `order_items.status = 'RETURNED'`
- Inserta `stock_movement` con `movement_type = 'RETURN'` en el lote original (restaura stock)
- Inserta `payment` con `payment_direction = 'OUT'`, `payment_type = 'ORDER_RETURN'`, `amount = item.total`

### EXCHANGE
- Ítem viejo: `order_items.status = 'RETURNED'`
- Inserta `stock_movement` con `movement_type = 'RETURN'` en el lote original
- Inserta nuevo `order_item` clonado del original con `lot_id = p_lot_id_new` y `status = 'COMPLETED'`
- Sin payment

---

## Cambios en tipos

### `MovementStatus` (`src/types/index.tsx`)
```ts
// Agregados para el flujo de devolución
'PENDING_RETURN' | 'RETURNED'
```

### `StockMovement.movement_type` (`src/types/stockMovements.tsx`)
```ts
// Agregado para restaurar stock en devoluciones
'RETURN'
```

### `PaymentType` (`src/types/payments.tsx`)
```ts
// Agregado para reembolsos de devolución
'ORDER_RETURN'
```

---

## Reembolsos

Los reembolsos se registran como `payment` con:
- `payment_direction: "OUT"`
- `payment_type: "ORDER_RETURN"`
- `payment_method`: el que elige el usuario en el dialog
- `amount`: el total del ítem devuelto

Para `PENDING` no se crea ningún payment — el reembolso queda implícitamente pendiente junto con el status del ítem.

Para `EXCHANGE` tampoco hay reembolso (intercambio neutro, mismo precio).

---

## Implementación SQL

### Archivos

| Archivo | Propósito |
|---|---|
| [`docs/sql/migration_return_types.sql`](../sql/migration_return_types.sql) | Agrega `PENDING_RETURN` y `RETURNED` al enum `movement_status` |
| [`docs/sql/fn_return_order_item.sql`](../sql/fn_return_order_item.sql) | Función principal `return_order_item` — operación atómica que ejecuta toda la lógica de devolución |

### Orden de ejecución

```
1. migration_return_types.sql   ← primero (agrega los valores faltantes al enum)
2. fn_return_order_item.sql     ← después (crea/reemplaza la función)
```

---

### Tablas afectadas por la función

| Tabla | Operación | Tipos |
|---|---|---|
| `order_items` | `UPDATE status` | Todos los tipos |
| `stock` | `UPDATE quantity / reserved_for_selling_quantity` | `RETURN`, `EXCHANGE` |
| `lots` | `UPDATE is_sold_out = FALSE` | `RETURN` |
| `stock_movements` | `INSERT` | `WASTE`, `RETURN`, `EXCHANGE` |
| `payments` | `INSERT` (OUT) | `WASTE`, `RETURN` |
| `order_items` | `INSERT` nuevo ítem | `EXCHANGE` |

---

### Estado de los ENUMs (verificado)

| Enum Postgres | Valor | Estado |
|---|---|---|
| `movement_status` | `PENDING_RETURN` | Faltaba — lo agrega la migración |
| `movement_status` | `RETURNED` | Faltaba — lo agrega la migración |
| `movement_type` | `RETURN` | Ya existe |
| `payment_type` | `ORDER_RETURN` | Ya existe |

### Otros supuestos a verificar antes de deployar

- La tabla `stock_movements` tiene columnas: `lot_id`, `stock_id`, `movement_type`, `quantity`, `qty_in_base_units`, `product_presentation_id`, `from_location_id`, `to_location_id`, `organization_id` — consistente con los params de `create_stock_movement_waste`.
- La tabla `payments` tiene `provider_id` nullable — se inserta `NULL` para devoluciones de cliente.
- `order_items.sell_unit` existe como columna (aparece en el tipo `OrderItem`).

---

## Fuera de scope

- Devoluciones parciales de cantidad (se devuelve el ítem completo)
- Intercambio por otro producto o presentación diferente
- Detección automática del método de reembolso
- Manejo de diferencia de precio en el intercambio
