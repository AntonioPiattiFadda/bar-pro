
# PowerSync — Pediclick

Local-first architecture sobre PowerSync + Supabase. Los GETs vienen de SQLite local (sin red, instantáneo). Los writes (INSERT/UPDATE/DELETE/RPC) van directo a Supabase. PowerSync sincroniza en tiempo real vía WebSocket persistente — sin polling.

**Este proyecto es el panel de administración** (gestión de stock, lotes, órdenes, clientes, precios). No es un POS.

**Estado actual:** NADA está implementado. Este documento describe la arquitectura objetivo y el plan de migración.

**Regla fundamental:** los writes SIEMPRE van directo a Supabase. Sin escritura offline, sin conflictos. La única fuente de verdad para writes es Supabase.

---

## Arquitectura

```
Supabase (fuente de verdad)
    ↕ WebSocket push (tiempo real)
PowerSync SQLite (local, en el dispositivo)
    ↓ db.getAll() / useQuery()
React components
```

- **Con internet:** cambios del servidor llegan en milisegundos vía WebSocket — la UI se actualiza sin recargar.
- **Sin internet:** GETs funcionan sobre SQLite. Writes fallan (comportamiento esperado — el admin necesita conexión para operar).
- **Escrituras offline:** NO. Los writes siempre van a Supabase. Esto elimina conflictos por diseño.

### Archivos a crear

| Archivo | Rol |
|---|---|
| `src/powersync/schema.ts` | Define las tablas y columnas en SQLite local |
| `src/powersync/connector.ts` | Autentica con PowerSync + sube writes a Supabase |
| `src/powersync/db.ts` | Singleton `PowerSyncDatabase` |
| `src/powersync/PowerSyncProvider.tsx` | Provider React |

---

## Reglas del sistema

**Regla de escrituras:** los GETs vienen de PowerSync local, los writes (INSERT/UPDATE/DELETE/RPC) siguen apuntando directo a Supabase. Sin excepción.

**PowerSync NO soporta JOINs en sync rules** — cada regla debe hacer `SELECT` de una sola tabla.

**PowerSync guarda la PK de Supabase como `id` en SQLite local.** Siempre aliasarla en queries:
```sql
SELECT id as client_id, full_name, ... FROM clients
SELECT id as product_id, product_name, ... FROM products
```

**Tablas sin `organization_id`** → requieren migración: `ALTER TABLE + UPDATE + trigger BEFORE INSERT` para heredar el org_id del registro padre.

### Checklist para agregar una tabla nueva

```
[ ] 1. Migración Supabase si la tabla no tiene organization_id
[ ] 2. ALTER PUBLICATION powersync ADD TABLE
[ ] 3. Agregar al schema  →  src/powersync/schema.ts
[ ] 4. Agregar sync rule en el dashboard de PowerSync
[ ] 5. Crear función local en service (db.getAll + adapter) o useQuery directo
[ ] 6. Crear adapter si hay JOIN/groupBy (filas planas → shape anidado)
[ ] 7. Actualizar el hook/componente que consume el service
```

---

## Fases de implementación

### Fase 1 — Página de Stock (actual)

Implementar PowerSync únicamente para las tablas que necesita el flujo completo de la página de stock (`/admin/stock`). Sin optimización de registros por ahora — se sincroniza todo el contenido de cada tabla. La optimización de qué registros traer (filtros por `is_finished`, `quantity > 0`, ventana de tiempo, etc.) es fase 2.

| Tabla | Servicio origen | SQL Supabase | Sync rules | Código GET local | Notas |
|---|---|---|---|---|---|
| `products` | `products.tsx` | ⏳ | ⏳ | ⏳ | |
| `product_presentations` | `productPresentations.tsx` | ⏳ | ⏳ | ⏳ | |
| `lots` | `lots.tsx` | ⏳ | ⏳ | ⏳ | Fase 2: filtrar `is_finished = false` |
| `stock` | `stock.tsx` | ⏳ | ⏳ | ⏳ | Fase 2: solo el stock de los lotes sincronizados (no un filtro global por quantity) |
| `locations` | `locations.tsx` | ⏳ | ⏳ | ⏳ | |
| `location_colors` | `locationColors.tsx` | ⏳ | ⏳ | ⏳ | Verificar `organization_id` |
| `categories` | `categories.tsx` | ⏳ | ⏳ | ⏳ | |
| `sub_categories` | `subCategories.tsx` | ⏳ | ⏳ | ⏳ | |
| `brands` | `brands.tsx` | ⏳ | ⏳ | ⏳ | |
| `public_images` | `images.tsx` | ⏳ | ⏳ | ⏳ | |


| `lot_containers_stock` | `lotContainer.tsx` | ⏳ | ⏳ | ⏳ |
| `order_items` | `lotHistory.tsx` | ⏳ | ⏳ | ⏳ | Fase 2: `lot_id IN (lots activos)` — tiene `lot_id` directo |
| `orders` | `lotHistory.tsx` | ⏳ | ⏳ | ⏳ | Fase 2: ventana 90 días — no tiene `lot_id`, llega via `order_items.order_id` |
| `stock_movements` | `lotHistory.tsx` | ⏳ | ⏳ | ⏳ | Fase 2: `lot_id IN (lots activos)` — tiene `lot_id` directo |
| `transformation_items` | `lotHistory.tsx` | ⏳ | ⏳ | ⏳ | Fase 2: `lot_id IN (lots activos)` — tiene `lot_id` directo |

Queries que quedan en Supabase aunque la tabla esté en local (necesitan lots cerrados o son puntuales):
- `getFollowingLotNumber` — necesita el max `lot_number` histórico // podemos hacer que busque en db directamente
- `getLastLotForPresentation` / `getLastLotForProduct` — puede devolver un lot cerrado// Podemos hacer que busque en sqlLite y si no encuentra en db
- `getLotById` — detalle puntual, puede ser cualquier lot// Podemos hacer que busque en sqlLite y si no encuentra en db
- `getProduct` — vista detalle, trae todos los lots incluso cerrados (Revisar porque lo usa el prodctEditSheet y me parece que fetchea lots al vicio)

---

### Fase 2 — Optimización de registros (pendiente de definir)

Una vez que Fase 1 funcione, evaluar qué recortes aplicar para no traer todos los registros de cada tabla:

- `lots` → solo `WHERE is_finished = false`
- `stock` → solo `WHERE quantity > 0`
- `order_items`, `orders`, `stock_movements` → ventana de 90 días
- Resto de tablas históricas: definir criterio según uso real

---

### Fase 3 — Resto de páginas (pendiente)

Tablas no necesarias para stock, a implementar cuando se trabaje cada sección:

| Tabla | Sección | Servicio origen |
|---|---|---|
| `clients` | Clientes | `clients.tsx` |
| `client_transactions` | Clientes | `clientTransactions.tsx` |
| `prices` | Precios | `prices.tsx` |
| `disabled_prices` | Precios | `prices.tsx` |
| `enabled_prices_clients` | Precios | `prices.tsx` |
| `providers` | Proveedores | `providers.tsx` |
| `purchasing_agents` | Proveedores | `purchasingAgents.tsx` |
| `iva` | Config | `iva.tsx` |
| `lots` (completo) | Stock/Lotes | `lots.tsx` |
| `lot_containers` | Lotes | `lotContainer.tsx` |
| `lot_containers_movements` | Lotes | `lotContainer.tsx` |
| `lot_traces` | Lotes | — |
| `load_orders` | Órdenes de carga | `loadOrders.tsx` |
| `transfer_orders` | Transferencias | `transferOrders.tsx` |
| `transfer_order_items` | Transferencias | `transferOrders.tsx` |
| `transformations` | Transformaciones | `transformations.tsx` |
| `payments` | Pagos | `payments.tsx` |
| `orders` (completo) | Órdenes | `orders.tsx` |
| `terminals` | Terminales | `terminals.tsx` |
| `terminal_sessions` | Terminales | `terminals.tsx` |
| `store_order_sequences` | Config | — |
| `mp_pos_config` | Config | — |
| `notifications` | General | — |
| `website_preferences` | Config | — |
| `organizations` | Superadmin | `organizations.tsx` |
| `users` | Auth | `profiles.tsx` |
| `integration_credentials` | Config | — (sensible, evaluar) |
| `sync_conflicts` | — | No aplica — sin escritura offline |

---

## YAML de sync rules — Fase 1 (página de stock)

> Solo las tablas necesarias para el flujo de stock. Pegar en el dashboard de PowerSync una vez que las migraciones SQL estén listas. Sin filtros de registros por ahora — eso es Fase 2.

```yaml
bucket_definitions:
  org_data:
    parameters: SELECT organization_id as org_id
                FROM users
                WHERE id = request.user_id()
    data:
      # Productos y presentaciones
      - SELECT * FROM products WHERE organization_id = bucket.org_id AND deleted_at IS NULL
      - SELECT * FROM product_presentations WHERE organization_id = bucket.org_id AND deleted_at IS NULL

      # Lotes y stock
      # Fase 2: lots → agregar WHERE is_finished = false
      # Fase 2: stock → filtrar solo stock de los lots sincronizados (no filtro global por quantity)
      - SELECT * FROM lots WHERE organization_id = bucket.org_id
      - SELECT * FROM stock WHERE organization_id = bucket.org_id
      - SELECT * FROM lot_containers_stock WHERE organization_id = bucket.org_id

      # Catálogo auxiliar
      - SELECT * FROM categories WHERE organization_id = bucket.org_id
      - SELECT * FROM sub_categories WHERE organization_id = bucket.org_id
      - SELECT * FROM brands WHERE organization_id = bucket.org_id
      - SELECT * FROM public_images WHERE organization_id = bucket.org_id

      # Locaciones
      - SELECT * FROM locations WHERE organization_id = bucket.org_id
      - SELECT * FROM location_colors WHERE organization_id = bucket.org_id

      # Historial de lote (Fase 2: agregar ventana 90 días)
      - SELECT * FROM orders WHERE organization_id = bucket.org_id AND deleted_at IS NULL
      - SELECT * FROM order_items WHERE organization_id = bucket.org_id
      - SELECT * FROM stock_movements WHERE organization_id = bucket.org_id
      - SELECT * FROM transformation_items WHERE organization_id = bucket.org_id
```

---

## Patrones de referencia rápida

**Query imperativa + adapter — JOIN con shape anidado:**
```tsx
import { usePowerSync } from '@powersync/react';

const db = usePowerSync();
const rows = await db.getAll<SQLiteProductRow>(SQL, params);
const products = adaptProductsFromSQLite(rows); // filas planas → Product[] anidado
```

**En hook de React Query (caché + loading state):**
```tsx
const db = usePowerSync();
const { data, isLoading } = useQuery({
  queryKey: ['product_presentations', productId],
  queryFn: () => getProductPresentationsLocal(db, productId),
});
```

**Query reactiva — tabla simple sin JOIN:**
```tsx
import { useQuery } from '@powersync/react';

const { data } = useQuery(
  `SELECT id as provider_id, provider_name FROM providers WHERE deleted_at IS NULL ORDER BY provider_name`
);
// se re-renderiza automáticamente cuando el dato local cambia
```
