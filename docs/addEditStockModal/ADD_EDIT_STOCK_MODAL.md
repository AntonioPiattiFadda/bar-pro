# Add / Edit Stock — Plan de modales

## Resumen

El flujo de stock se consolida en **dos únicos modales**. No existe más el modo `sheet` de precios.

| Modal | Antes | Propósito |
|---|---|---|
| `AddLot` | `addLotBtn.tsx` | Crear un lote nuevo |
| `EditLotData` | `EditLotCostsBtn.tsx` | Editar datos de un lote existente |

---

## Modal 1 — `AddLot`

**Cuándo se abre:** botón "Agregar stock" en la vista de productos.

**Elementos:**
- Selector de producto
- Selector de presentación
- Input de cantidad de stock nuevo (prominente, en azul)
- Grilla de costos (Compra / Envío / Descarga / Extra / Total final calculado)
- Tab de asignación de stock a ubicaciones
- Panel de precios inline (siempre visible a la derecha)

**Comportamiento de precios inline:**
- Se alimenta con los costos que el usuario va ingresando en la grilla en tiempo real.
- Es de solo lectura dentro del modal; el usuario puede editar los precios directamente desde el panel inline.

---

## Modal 2 — `EditLotData`

**Cuándo se abre:**
1. Desde el botón de edición en la fila del lote → modo normal (foco en costos).
2. Desde cualquier punto de entrada que antes abría el **sheet de precios** → modo precios resaltado (ver abajo).

**Elementos:**
- Cabecera de solo lectura: producto, presentación, stock inicial
- Grilla de costos (igual que `AddLot`, pero el stock inicial no es editable)
- Panel de precios inline (siempre visible a la derecha)

**Comportamiento de costos:**
- Se pre-cargan con los valores del último lote registrado del producto/presentación.

**Modo precios resaltado:**
- Mismo layout que el modo normal (costos izquierda, precios derecha).
- El panel de precios aparece visualmente destacado (borde, fondo o indicador) para guiar al usuario.
- El usuario puede igualmente editar costos; si los cambia, los precios inline se actualizan.

---

## `ManageProductPrices` — cambios

| Modo | Estado |
|---|---|
| `inline` | Se mantiene — es el que vive dentro de `AddLot` y `EditLotData` |
| `sheet` | **Desaparece** — todos los puntos de entrada que lo usaban ahora abren `EditLotData` en modo precios resaltado |

---

## Notas de implementación

- La lógica de cálculo de costos (`calcFromBulk`, `calcFromUnit`, `calcFromTotal`) es compartida entre ambos modales y no cambia.
- `EditLotData` recibe el lote como prop (ya tiene los datos); `AddLot` arranca desde `emptyLot`.
- El prop que controla el modo resaltado puede ser `focusPrices?: boolean` o similar.
