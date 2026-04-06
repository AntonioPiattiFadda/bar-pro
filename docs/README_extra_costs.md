# Extra Costs — Diseño de la funcionalidad

## Concepto

Al agregar un lote o una transformación, el usuario puede desglosar los costos extras que componen el costo final por unidad (flete, mano de obra, almacenamiento, etc.).

En base de datos solo nos interesa guardar `cost_per_unit`. El cálculo por bulto o por presentación se hace en la UI.

---

## Tabla: `extra_cost_presets`

Catálogo de nombres de costos predefinidos por organización. El usuario los configura una vez y los reutiliza en cualquier lote o transformación.

```sql
CREATE TABLE extra_cost_presets (
  extra_cost_preset_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  organization_id      uuid NOT NULL,
  name                 text NOT NULL  -- ej: "Flete", "Mano de obra", "Almacenamiento"
);
```

**Por qué existe:** evita inconsistencias de escritura ("flete", "Flete", "FLETE") que impedirían agrupar o reportar costos correctamente.

---

## Tabla: `lot_extra_costs`

Costos extras asociados a un lote específico.

```sql
CREATE TABLE lot_extra_costs (
  lot_extra_cost_id    bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  lot_id               bigint NOT NULL REFERENCES lots(lot_id),
  extra_cost_preset_id bigint REFERENCES extra_cost_presets(extra_cost_preset_id),
  extra_cost_name      text NOT NULL,  -- fallback si no usa preset
  cost_per_unit        numeric NOT NULL
);
```

---

## Tabla: `transformation_extra_costs`

Costos extras asociados a una transformación (ej: hora de trabajo del empleado).

```sql
CREATE TABLE transformation_extra_costs (
  transformation_extra_cost_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  transformation_id            bigint NOT NULL REFERENCES transformations(transformation_id),
  extra_cost_preset_id         bigint REFERENCES extra_cost_presets(extra_cost_preset_id),
  extra_cost_name              text NOT NULL,
  cost_per_unit                numeric NOT NULL
);
```

---

## Cambios en la tabla `lots`

Se eliminan todas las columnas de costos desglosados. El único costo que persiste es `final_cost_per_unit`, que representa la sumatoria de todos los extras.

**Columnas a eliminar:**
- `purchase_cost_per_unit`
- `download_cost_per_unit`
- `delivery_cost_per_unit`
- `extra_cost_per_unit`

**Columna que permanece:**
- `final_cost_per_unit` — calculado en el frontend como `SUM(lot_extra_costs.cost_per_unit)` y enviado al RPC al guardar.

---

## Flujo general

1. El usuario abre el form de agregar lote o transformación.
2. Agrega uno o más costos extras seleccionando de los presets (o escribiendo un nombre libre).
3. La UI calcula el `final_cost_per_unit` en tiempo real.
4. Al guardar, el RPC inserta el lote/transformación con `final_cost_per_unit` y los extras en su tabla correspondiente.
