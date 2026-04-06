# Panel SUPERADMIN

Panel de gestión de infraestructura cross-tenant para el dueño del SaaS (Pediclick).

## Acceso

- **Ruta:** `/superadmin`
- **Rol requerido:** `SUPERADMIN` (guard `SuperAdminAuth`)
- **Botón en header:** visible solo si `role === 'SUPERADMIN'`

---

## Arquitectura

```
src/
├── pages/admin/superadmin/
│   ├── SuperAdmin.tsx                    ← página principal
│   └── components/
│       ├── OrgStatsHeader.tsx            ← cards de estadísticas globales
│       ├── OrgSelector.tsx               ← select que escribe ?orgId= en URL
│       ├── OrgNodeGraph.tsx              ← árbol visual de nodos
│       ├── AddLocationDialog.tsx         ← dialog para crear locación
│       └── AddTerminalDialog.tsx         ← dialog para crear terminal
│
├── pages/admin/auth/components/
│   └── superAdminAuth.tsx                ← route guard (role !== 'SUPERADMIN' → /dashboard)
│
├── service/
│   └── superadmin.tsx                    ← todas las queries y mutaciones
│
└── utils/
    └── locations.ts                      ← formatLocationType()
```

---

## Jerarquía de nodos

```
SUPERADMIN
│
├── 🏢 Organization A
│   ├── 📍 Locación 1 (Tienda)
│   │   ├── 🖥️ Terminal 1-A  [is_master: true]   ← Terminal madre
│   │   └── 🖥️ Terminal 1-B  [is_master: false]
│   └── 📍 Locación 2 (Depósito)
│       └── 🖥️ Terminal 2-A  [is_master: true]
│
└── 🏢 Organization B
    └── 📍 Locación 3 (Tienda)
        ├── 🖥️ Terminal 3-A  [is_master: true]
        └── 🖥️ Terminal 3-B  [is_master: false]
```

---

## Componentes

### `OrgStatsHeader`
Muestra 4 stat cards globales calculadas sobre todas las organizaciones activas:
- Total de organizaciones
- Total de locaciones
- Organizaciones operativas (con al menos 1 locación)
- Organizaciones sin locaciones (warning)

Query: `["superadmin-orgs"]` → `getOrganizationsWithLocationCount()`

---

### `OrgSelector`
Select que setea `?orgId=<uuid>` en los searchParams de la URL.
Reutiliza el cache `["superadmin-orgs"]` — sin refetch extra.
Muestra el `max_terminals` de la org seleccionada como badge.

---

### `OrgNodeGraph`
Árbol visual jerárquico. Se monta cuando hay `orgId` en la URL.

Query: `["superadmin-org-tree", orgId]` → `getOrgTree(orgId)`

**Nodo raíz (Organization):**
- Nombre, cantidad de locaciones, max terminales
- Lista de usuarios de la org (nombre, email, rol)

**Nodo Location:**
- Ícono según tipo: `Store` (Tienda) o `Warehouse` (Depósito)
- Borde superior en cyan (Tienda) o naranja (Depósito)
- Botón fantasma `+ terminal` al final de la fila

**Nodo Terminal:**
- `is_master = true` → ícono ámbar + badge `Shield` + label "master"
- `is_master = false` → gris, sin decoración

**Botón fantasma `+ locación`:**
- Mismo ancho que una location card (`w-48`)
- Borde punteado, se activa al hover
- Abre `AddLocationDialog`

---

### `AddLocationDialog`
Crea una locación para la org seleccionada.

Campos: `name`, `type` (STORE / STOCKROOM), `address`

Mutación: `createLocationForOrg(orgId, formData)`

Invalida: `["superadmin-org-tree", orgId]` y `["superadmin-orgs"]`

---

### `AddTerminalDialog`
Crea una terminal para una locación específica.

Campos: `name`, `is_master` (toggle deshabilitado si ya existe master)

Mutación: `createTerminalForLocation(orgId, locationId, name, isMaster)`

Invalida: `["superadmin-org-tree", orgId]`

---

## Service (`src/service/superadmin.tsx`)

| Función | Descripción |
|---|---|
| `getOrganizationsWithLocationCount()` | Todas las orgs activas + count de locaciones |
| `getOrgById(orgId)` | Org con sus locaciones (sin terminales) |
| `getOrgTree(orgId)` | Org + locaciones + terminales + usuarios |
| `createLocationForOrg(orgId, formData)` | Inserta una locación con el orgId explícito |
| `createTerminalForLocation(orgId, locationId, name, isMaster)` | Inserta una terminal |

### Tipos exportados
```ts
OrgWithLocationCount   // Organization + locations: { count: number }[]
OrgDetail              // Organization + Location[]
OrgUser                // Pick<UserProfile, 'id' | 'full_name' | 'email' | 'role'>
TerminalNode           // { terminal_id, name, is_master, deleted_at }
LocationNode           // Location + terminals: TerminalNode[]
OrgTree                // Organization + LocationNode[] + OrgUser[]
```

---

## Invariantes de negocio

- Cada locación tiene **exactamente una** terminal con `is_master = true`
- El dialog de terminal deshabilita el toggle de master si la locación ya tiene uno
- El SUPERADMIN **no pertenece** a ninguna organización (`organization_id IS NULL`)
- `max_terminals` aplica por organización (suma de todas sus locaciones)

---

## RLS — problema conocido

Ver [`rls-infinite-recursion.md`](./rls-infinite-recursion.md)

Las policies de SUPERADMIN sobre `public.users` deben usar `public.get_my_role()` en lugar de un subquery a `users` para evitar recursión infinita.

---

## Migración SQL pendiente en `terminals`

```sql
ALTER TABLE public.terminals
  ADD COLUMN location_id bigint REFERENCES public.locations(location_id),
  ADD COLUMN is_master boolean NOT NULL DEFAULT false;

CREATE UNIQUE INDEX unique_master_terminal_per_location
  ON public.terminals (location_id)
  WHERE is_master = true AND deleted_at IS NULL;
```
