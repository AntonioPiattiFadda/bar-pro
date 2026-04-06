# Diseño de Schema — Empleados y Usuarios

## Contexto

El sistema tiene una tabla `users` que unifica todos los roles (`OWNER`, `MANAGER`, `EMPLOYEE`).
Los empleados requieren atributos específicos (horarios, contratos, biometría) que no aplican a owners ni managers.

La solución es una **tabla de extensión `employee_details`** más tablas dedicadas para horarios y biometría, vinculadas a `users` por FK.

---

## Por qué NO tablas separadas

- Supabase Auth genera un UUID por usuario que vive en `users` — no se puede evitar
- Todo el código existente (sesiones de terminal, tickets impresos, cancelaciones de órdenes) lee directamente de `users`
- Separar completamente obligaría a duplicar lógica de auth y romper queries actuales

## Por qué tabla de extensión + tablas dedicadas

- `users` mantiene solo identidad, autenticación y rol
- `employee_details` encapsula datos de contrato/remuneración y campos movidos desde `users`
- `employee_schedules` es una tabla relacional propia (un empleado puede tener múltiples turnos, historico de cambios)
- `employee_biometrics` es una tabla propia (un empleado puede tener múltiples métodos: huella + tarjeta + PIN)
- Las queries que no necesitan datos de empleado (tickets, sesiones) no cambian

---

## Schema

### `users` (modificada)

Campos eliminados: `store_id`, `parent_user_id`, `job_position` — se mueven a `employee_details` o son reemplazados por `organization_id`.

```sql
users (
  id              uuid PRIMARY KEY,  -- mismo UUID de Supabase Auth
  email           text NOT NULL,
  full_name       text,
  role            text,              -- OWNER | MANAGER | EMPLOYEE
  avatar_url      text,
  phone           text,
  is_verified     boolean,
  organization_id uuid,
  created_at      timestamptz,
  updated_at      timestamptz,
  deleted_at      timestamptz
)
```

---

### `employee_details` (nueva)

Extensión 1:1 de `users`. Solo existe para empleados y managers.

```sql
employee_details (
  user_id              uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,

  -- Campos movidos desde users
  job_position         text,

  -- Contrato
  contract_start       date,
  contract_end         date,          -- null si indefinido

  -- Metadatos
  created_at           timestamptz DEFAULT now(),
  updated_at           timestamptz DEFAULT now()
)
```

---

### `employee_schedules` (nueva)

Una fila por **bloque de horario** por día. Múltiples filas en el mismo día = horario partido.
Permite histórico: al cambiar el horario se cierra `effective_to` del bloque anterior y se inserta uno nuevo.

```sql
employee_schedules (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id          uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,

  day_of_week      int  NOT NULL,  -- 0=lunes … 6=domingo
  start_time       time NOT NULL,
  end_time         time NOT NULL,

  -- Vigencia del bloque
  effective_from   date NOT NULL DEFAULT current_date,
  effective_to     date,           -- null = vigente actualmente

  created_at       timestamptz DEFAULT now()
)
```

**Ejemplo — viernes con horario partido:**

| user_id | day_of_week | start_time | end_time | effective_from | effective_to |
|---|---|---|---|---|---|
| abc-123 | 0 (lun) | 08:00 | 17:00 | 2026-01-01 | null |
| abc-123 | 1 (mar) | 08:00 | 17:00 | 2026-01-01 | null |
| abc-123 | 4 (vie) | 08:00 | 13:00 | 2026-01-01 | null |
| abc-123 | 4 (vie) | 16:00 | 20:00 | 2026-01-01 | null |

El viernes tiene dos bloques. La query los devuelve ambos ordenados por hora de inicio.

**Query para horario vigente de un empleado:**

```sql
SELECT day_of_week, start_time, end_time
FROM employee_schedules
WHERE user_id = $1
  AND effective_from <= current_date
  AND (effective_to IS NULL OR effective_to >= current_date)
ORDER BY day_of_week, start_time;
```

---

### `employee_biometrics` (nueva)

Una fila por método de identificación. Un empleado puede tener huella + tarjeta + PIN simultáneamente.

```sql
employee_biometrics (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id          uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,

  biometric_type   text NOT NULL,   -- FINGERPRINT | CARD | FACE

  is_active        boolean DEFAULT true,
  created_at       timestamptz DEFAULT now()
)
```

**Ejemplo de datos:**

| user_id | biometric_type | is_active |
|---|---|---|---|---|
| abc-123 | CARD | true |
| abc-123 | FINGERPRINT |false |

---

## Relaciones

```
users (1)
  ├── employee_details     (1:1)  — contrato, salario, store, job_position
  ├── employee_schedules   (1:N)  — turnos por día, con histórico
  └── employee_biometrics  (1:N)  — métodos de identificación
```

---

## Queries

### Crear empleado completo

```sql
-- 1. Insertar en users
INSERT INTO users (id, email, full_name, role, organization_id, ...)
VALUES (...);

-- 2. Insertar detalles de contrato
INSERT INTO employee_details (user_id, contract_type, contract_start, salary, ...)
VALUES ($user_id, ...);

-- 3. Insertar turnos (uno por día trabajado)
INSERT INTO employee_schedules (user_id, day_of_week, start_time, end_time)
VALUES ($user_id, 0, '08:00', '17:00'),
       ($user_id, 1, '08:00', '17:00'),
       ($user_id, 4, '08:00', '13:00');

-- 4. Insertar biometría (opcional)
INSERT INTO employee_biometrics (user_id, biometric_type)
VALUES ($user_id, 'CARD', );
```

### Listar empleados con detalles de contrato

```sql
SELECT u.id, u.full_name, u.email, u.role,
       ed.store_id, ed.job_position
FROM users u
LEFT JOIN employee_details ed ON ed.user_id = u.id
WHERE u.organization_id = $1
  AND u.role IN ('EMPLOYEE', 'MANAGER')
  AND u.deleted_at IS NULL;
```

### Ticket / sesión de terminal — sin cambios

```sql
SELECT full_name, email FROM users WHERE id = $user_id;
```

---

## Flujo de creación en la app

```
Form de nuevo empleado
├── Paso 1 — Cuenta
│   ├── email, password         → users (Supabase Auth)
│   ├── full_name, role         → users
│   └── organization_id         → users (heredado del owner logueado)
│
├── Paso 2 — Contrato
│   ├── job_position  → employee_details
│   ├── start/end → employee_details
│
├── Paso 3 — Horario
│   └── turnos por día          → employee_schedules (N filas)
│
└── Paso 4 — Biometría (opcional)
    └── tarjeta / huella        → employee_biometrics
```

---

## Campos mínimos para registrar un empleado

| Campo | Tabla | Obligatorio | Nota |
|---|---|---|---|
| `email` | `users` | Sí | Credencial de login |
| `password` | auth | Sí | Solo para Supabase Auth |
| `full_name` | `users` | Sí | Aparece en tickets impresos |
| `role` | `users` | Sí | `EMPLOYEE` o `MANAGER` |
| `organization_id` | `users` | Sí | Heredado del owner logueado |
| `store_id` | `employee_details` | Sí | Local al que pertenece |
| `job_position` | `employee_details` | Recomendado | — |
| `contract_start` | `employee_details` | Recomendado | — |
| `day_of_week` + horario | `employee_schedules` | Opcional | N filas |

---

## Lo que no cambia

- `openTerminalSession()` — usa solo `user.id`, sin tocar tablas nuevas
- Tickets impresos — leen `user.full_name`, sin cambios
- `SetupSession` — lee `user.role` para permisos, sin cambios

---

## Estado de implementación frontend (2026-04-01)

### ✅ Completado

**Tipos** (`src/types/`)
- `employeeDetails.tsx` — interfaz `EmployeeDetails`
- `employeeSchedule.tsx` — interfaz `EmployeeSchedule`
- `employeeBiometric.tsx` — interfaz `EmployeeBiometric` + tipo `BiometricType`
- `users.tsx` — agrega campo `employee_details?: EmployeeDetails[] | null` a `UserProfile`

**Validadores** (`src/validator/teamMembers.tsx`)
- Eliminado `store_id` de `createTeamMemberSchema` y `editTeamMemberSchema`
- Agregados `employeeDetailsSchema`, `employeeScheduleSchema`, `employeeBiometricSchema`
- Exportados tipos inferidos (`CreateTeamMemberInput`, `EmployeeDetailsInput`, etc.)

**Constantes** (`src/constants/teamMembers.tsx`)
- Agrega `emptyEmployeeDetails`

**Service** (`src/service/profiles.tsx`)
- `getUserTeamMembers` — hace `select("*, employee_details(*)")` para traer cargo junto con cada miembro
- `createTeamMember` — acepta `employeeDetails` opcional; inserta en `employee_details` después de crear el usuario en `users`
- `editTeamMember` — acepta `employeeDetails` opcional; hace `upsert` en `employee_details`

**UI** (`src/pages/admin/teamMembers/`)
- `TeamMemberTable.tsx` — columna "Cargo" mostrando `employee_details?.[0]?.job_position`

### ⏳ Pendiente

- **Form multi-paso** en `AddTeamMemberBtn.tsx` (Pasos 1–4)
- **Form de edición** en `EditTeamMemberBtn.tsx` con campos de `employee_details`
- **`employee_schedules`** — UI para gestionar turnos por día
- **`employee_biometrics`** — UI para gestionar métodos de identificación

### Nota sobre `store_id`

El SQL schema de `employee_details` no incluye `store_id`, pero la tabla de "Campos mínimos" y la query de ejemplo sí lo referencian. Por ahora no se implementó en el frontend. Definir si se agrega al schema SQL antes de continuar.
