# OrgNodeGraph — Árbol de Nodos

Componente visual que representa la jerarquía completa de una organización: locations y terminals, con diferenciación entre terminal madre e hijas.

## Ubicación

```
src/pages/admin/superadmin/components/OrgNodeGraph.tsx
```

---

## Estructura visual

```
┌──────────────────────────────────────┐
│  🏢 Nombre Organización              │
│  ─────────────────────────────────   │
│  Usuarios:                           │
│    👤 Juan Pérez   juan@x.com  Dueño │
│    👤 Ana García   ana@x.com  Gerente│
│  Loc: 2   Max term: 10               │
└──────────────┬───────────────────────┘
               │
       ┌───────┴────────┐
       │                │
┌──────┴──────┐  ┌──────┴──────┐   ┌ ─ ─ ─ ─ ─┐
│  📍 Tienda  │  │ 📦 Depósito │     +  locación
│  ─────────  │  │  ─────────  │   └ ─ ─ ─ ─ ─┘
│  3 terminales│  │ 1 terminal  │
└──────┬──────┘  └──────┬──────┘
       │                │
  ┌────┼────┐        ┌──┘
  │    │    │        │
🖥️⭐  🖥️   🖥️  ┌─ ─┐  🖥️⭐
master sec  sec  +term  master
```

`⭐` = terminal madre (`is_master: true`)
`+ locación` / `+ term` = botones fantasma para agregar

---

## Nodos

### Organization (raíz)
- Fondo ámbar translúcido con glow
- Muestra: nombre, cantidad de locaciones, max terminales
- Lista de usuarios con nombre, email y badge de rol
- Roles: `Dueño` (ámbar), `Gerente` / `Empleado` (gris)

### Location
| Tipo | Color borde | Ícono |
|------|-------------|-------|
| `STORE` → Tienda | Cyan `#22d3ee` | `Store` |
| `STOCKROOM` → Depósito | Naranja `#fb923c` | `Warehouse` |

Muestra: nombre, tipo (traducido), cantidad de terminales.

### Terminal
| Estado | Color | Decoración |
|--------|-------|------------|
| `is_master: true` | Ámbar `#f59e0b` | Badge `Shield`, glow, label "master" |
| `is_master: false` | Gris `#475569` | Sin decoración |

La terminal madre siempre se renderiza primera en la fila.

---

## Botones fantasma

Nodos "vacíos" que abren un dialog al hacer click. Tienen el **mismo tamaño** que el nodo real al que representan.

### `+ locación`
- Ancho: `w-48` (igual a LocationNodeCard)
- Altura mínima: `90px`
- Borde punteado, hover sutil
- Abre `AddLocationDialog`

### `+ terminal`
- Tamaño: `w-10 h-10` (igual al ícono de terminal)
- Borde punteado, hover sutil
- Siempre al final de la fila de terminales de cada location
- Abre `AddTerminalDialog`

---

## Query de datos

```ts
getOrgTree(orgId)
// SELECT organizations + locations + terminals + users
// Filtros: deleted_at IS NULL en los 4 niveles
```

Cache key: `["superadmin-org-tree", orgId]`

Ambos dialogs invalidan este cache al crear exitosamente.

---

## Lógica de `is_master`

- Cada location puede tener **exactamente una** terminal madre
- `AddTerminalDialog` recibe `hasMaster: boolean`
  - Si `hasMaster = true`: el toggle de master aparece deshabilitado
  - Si `hasMaster = false`: el toggle viene activado por defecto
- La restricción también existe a nivel DB (unique index)

---

## Utilidad de formato

```ts
// src/utils/locations.ts
formatLocationType("STORE")     // → "Tienda"
formatLocationType("STOCKROOM") // → "Depósito"
formatLocationType("STOCK_ROOM")// → "Depósito"
```

---

## Scroll y layout

El árbol usa `overflow-x-auto` para soportar orgs con muchas locaciones. Los nodos se renderizan con `min-w-max` para no colapsar en pantallas chicas.

Las líneas de conexión son `div` con `w-px` o `h-px` — sin SVG ni librerías de grafos.
