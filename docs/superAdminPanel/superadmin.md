# SUPERADMIN — Panel de Gestión de Infraestructura

## Rol y alcance

El usuario con `role = 'SUPERADMIN'` es el dueño del SaaS (Pediclick). Opera **cross-tenant**: no tiene `organization_id` propio y accede a todos los datos sin restricción de RLS.

---

## Jerarquía de nodos

```
SUPERADMIN
│
├── 🏢 Organization A
│   ├── 📍 Location 1 (type: STORE)
│   │   ├── 🖥️ Terminal 1-A  [is_master: true]   ← Terminal madre
│   │   └── 🖥️ Terminal 1-B  [is_master: false]
│   │
│   └── 📍 Location 2 (type: STOCKROOM)
│       └── 🖥️ Terminal 2-A  [is_master: true]   ← Terminal madre
│
└── 🏢 Organization B
    └── 📍 Location 3 (type: STORE)
        ├── 🖥️ Terminal 3-A  [is_master: true]   ← Terminal madre
        └── 🖥️ Terminal 3-B  [is_master: false]
```

---

## Estructura de tablas involucradas

### `organizations`
| Columna | Tipo | Notas |
|---|---|---|
| `organization_id` | uuid PK | |
| `organization_name` | text | |
| `max_terminals` | numeric | Límite por suscripción |
| `deleted_at` | timestamptz | Soft delete |

### `locations`
| Columna | Tipo | Notas |
|---|---|---|
| `location_id` | bigint PK | |
| `organization_id` | uuid FK → organizations | |
| `name` | text | |
| `type` | text | `'STORE'` \| `'STOCKROOM'` |
| `address` | text | |
| `deleted_at` | timestamptz | Soft delete |

### `terminals` ← requiere migración
| Columna | Tipo | Notas |
|---|---|---|
| `terminal_id` | bigint PK | |
| `organization_id` | uuid FK → organizations | Ya existe |
| `location_id` | bigint FK → locations | **⚠️ AGREGAR** |
| `name` | text | |
| `is_master` | boolean | **⚠️ AGREGAR** — terminal madre de la location |
| `deleted_at` | timestamptz | Ya existe |

---

## Migración SQL requerida

```sql
ALTER TABLE public.terminals
  ADD COLUMN location_id bigint REFERENCES public.locations(location_id),
  ADD COLUMN is_master boolean NOT NULL DEFAULT false;

-- Restricción: solo una terminal master por location
CREATE UNIQUE INDEX unique_master_terminal_per_location
  ON public.terminals (location_id)
  WHERE is_master = true AND deleted_at IS NULL;
```

---

## Query del panel SUPERADMIN

```sql
SELECT
  o.organization_id,
  o.organization_name,
  o.max_terminals,
  l.location_id,
  l.name        AS location_name,
  l.type        AS location_type,
  l.address,
  t.terminal_id,
  t.name        AS terminal_name,
  t.is_master,
  t.deleted_at  AS terminal_deleted_at
FROM organizations o
LEFT JOIN locations l
  ON l.organization_id = o.organization_id AND l.deleted_at IS NULL
LEFT JOIN terminals t
  ON t.location_id = l.location_id AND t.deleted_at IS NULL
WHERE o.deleted_at IS NULL
ORDER BY o.organization_name, l.name, t.is_master DESC, t.name;
```

---

## RLS — Acceso SUPERADMIN

Las políticas existentes deben incluir `SUPERADMIN` en las tablas `locations` y `terminals`. Ejemplo:

```sql
-- locations (si no existe política para SUPERADMIN)
CREATE POLICY "superadmin_full_access_locations"
  ON public.locations
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.users
      WHERE id = auth.uid() AND role = 'SUPERADMIN'
    )
  );

-- terminals (ídem)
CREATE POLICY "superadmin_full_access_terminals"
  ON public.terminals
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.users
      WHERE id = auth.uid() AND role = 'SUPERADMIN'
    )
  );
```

---

## Invariantes de negocio

- Cada `location` tiene **exactamente una** terminal con `is_master = true`.
- Una terminal sin `location_id` es inválida (se debe asignar antes de activar).
- `max_terminals` en `organizations` aplica por organización (suma de todas sus locations).
- El SUPERADMIN **no pertenece** a ninguna organización (`organization_id IS NULL` en `users`).