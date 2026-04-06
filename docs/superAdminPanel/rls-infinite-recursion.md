# RLS Infinite Recursion en `public.users`

## El problema

PostgreSQL evalúa las RLS policies **antes** de ejecutar cualquier query. Si una policy sobre `tabla X` hace un subquery a `tabla X`, se genera un loop infinito:

```
SELECT * FROM public.users          ← query original
  → evaluar policy
    → SELECT ... FROM public.users  ← subquery dentro de la policy
        → evaluar policy
          → SELECT ... FROM public.users
              → 💥 infinite recursion detected
```

### Policies que lo causaron

```sql
CREATE POLICY "superadmin_select_users"
  ON public.users FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.users   -- ← subquery a la misma tabla
      WHERE id = (SELECT auth.uid()) AND role = 'SUPERADMIN')
  );
```

Las 4 policies creadas (`SELECT`, `INSERT`, `UPDATE`, `DELETE`) tenían el mismo patrón.

### Síntoma en el frontend

```
Error: infinite recursion detected in policy for relation "users"
```

Aparecía en cualquier query que tocara `users`, incluyendo:
- `getUserDataByUid` → Header
- `getOrganizationId` → LocationsContext
- El embed `users(...)` en `getOrgTree` del panel SUPERADMIN

---

## La solución

Usar una función `SECURITY DEFINER` para leer el rol del usuario actual. Al ser `SECURITY DEFINER`, corre con los permisos del dueño (postgres), **saltea RLS**, y rompe la recursión.

```sql
-- 1. Crear la función helper
CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.users WHERE id = auth.uid();
$$;

-- 2. Eliminar las policies recursivas
DROP POLICY IF EXISTS "superadmin_select_users" ON public.users;
DROP POLICY IF EXISTS "superadmin_insert_users" ON public.users;
DROP POLICY IF EXISTS "superadmin_update_users" ON public.users;
DROP POLICY IF EXISTS "superadmin_delete_users" ON public.users;

-- 3. Recrearlas usando la función
CREATE POLICY "superadmin_select_users"
  ON public.users FOR SELECT TO authenticated
  USING (public.get_my_role() = 'SUPERADMIN');

CREATE POLICY "superadmin_insert_users"
  ON public.users FOR INSERT TO authenticated
  WITH CHECK (public.get_my_role() = 'SUPERADMIN');

CREATE POLICY "superadmin_update_users"
  ON public.users FOR UPDATE TO authenticated
  USING (public.get_my_role() = 'SUPERADMIN')
  WITH CHECK (public.get_my_role() = 'SUPERADMIN');

CREATE POLICY "superadmin_delete_users"
  ON public.users FOR DELETE TO authenticated
  USING (public.get_my_role() = 'SUPERADMIN');
```

---

## Regla general

> **Nunca hacer un subquery a `tabla X` dentro de una policy que está ON `tabla X`.**

| ❌ Recursivo | ✅ Correcto |
|---|---|
| `EXISTS (SELECT 1 FROM public.users WHERE ...)` dentro de policy ON `users` | `public.get_my_role() = 'SUPERADMIN'` |
| Subquery a la misma tabla protegida | Función `SECURITY DEFINER` que bypasea RLS |

Esta regla aplica a cualquier tabla, no solo `users`. Si una policy en `orders` necesita verificar el rol del usuario, **no** debe hacer `SELECT FROM users` — debe usar `get_my_role()` u otra función equivalente.
