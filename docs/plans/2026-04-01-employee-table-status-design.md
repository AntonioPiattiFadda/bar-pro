# Diseño: Estado de empleados en tabla + flujo de configuración por secciones

## Fecha: 2026-04-01

---

## Problema

El registro de un empleado se hace en varias secciones independientes (no secuenciales). El admin puede crear la cuenta un día y configurar el contrato otro. La tabla actual no refleja qué secciones están completas.

---

## Tabla de empleados

Columnas finales:

| Acciones | Nombre | Email | Rol | Cargo | Contrato | Horario | Biometría |
|---|---|---|---|---|---|---|---|
| ✏️ 🗑️ | Juan Pérez | juan@... | Empleado | Cajero | 🟢 | ⚪ | ⚪ |

### Lógica de badges

| Badge | Verde | Gris |
|---|---|---|
| **Contrato** | `employee_details` tiene `job_position` o `contract_start` no nulo | registro vacío |
| **Horario** | al menos 1 fila en `employee_schedules` | sin filas |
| **Biometría** | al menos 1 fila activa en `employee_biometrics` | sin filas activas |

Cada badge es clickeable y abre el modal de esa sección.

### Query

```ts
.select("*, employee_details(*), employee_schedules(id), employee_biometrics(id)")
```

Solo trae IDs de schedules y biometrics para evaluar existencia sin sobrecargar la respuesta.

---

## Flujo post-creación

Al crear la cuenta del empleado, en vez de cerrar el modal se muestra una pantalla de confirmación:

```
✓ Empleado creado

  [ Configurar contrato ]     [ Ir a la tabla ]
```

Si elige configurar contrato, el modal cambia al form de employee_details. Al guardar:

```
✓ Contrato guardado

  [ Configurar horario ]     [ Ir a la tabla ]
```

Al guardar horario, vuelve a la tabla (biometría se configura solo desde la tabla por ser hardware-dependiente).

---

## Modales por sección

| Trigger | Modal |
|---|---|
| ✏️ (lápiz) | Datos básicos: nombre, rol, teléfono |
| Badge Contrato | Form de `employee_details`: cargo, inicio/fin de contrato |
| Badge Horario | Listado de turnos por día + agregar/editar |
| Badge Biometría | Métodos registrados + agregar |

Cada modal tiene responsabilidad única.

---

## Componentes nuevos/modificados

- `TeamMemberTable` — agregar columnas Contrato, Horario, Biometría con badges clickeables
- `AddTeamMemberBtn` — agregar pantalla de confirmación post-creación con navegación a secciones
- `ContractModal` — form de `employee_details`
- `ScheduleModal` — CRUD de `employee_schedules`
- `BiometricModal` — CRUD de `employee_biometrics`
- `getUserTeamMembers` — actualizar select para traer schedules y biometrics
