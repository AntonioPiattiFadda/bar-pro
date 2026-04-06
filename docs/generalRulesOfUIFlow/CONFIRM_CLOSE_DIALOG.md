# Patrón: Confirmación al cerrar un modal con cambios sin guardar

## Problema

Cuando un modal contiene un formulario editable, el usuario puede cerrar accidentalmente
(click afuera, Escape, botón Cancelar) y perder cambios no guardados sin ninguna advertencia.

## Solución: `ConfirmCloseDialog`

Componente genérico en `src/components/ui/confirm-close-dialog.tsx`.

```tsx
<ConfirmCloseDialog
  open={confirmClose}
  title="¿Cerrar sin guardar?"
  description="Los cambios en los costos del lote no se guardarán."
  onConfirm={doClose}
  onCancel={() => setConfirmClose(false)}
/>
```

## Implementación en el modal

### 1. Estado

```tsx
const [isDirty, setIsDirty] = useState(false);
const [confirmClose, setConfirmClose] = useState(false);
```

### 2. Funciones de cierre

```tsx
const doClose = () => {
  // reset de todo el estado del form
  setIsDirty(false);
  setConfirmClose(false);
  setIsOpen(false);
};

const handleCloseRequest = () => {
  if (isDirty) {
    setConfirmClose(true);
  } else {
    doClose();
  }
};
```

### 3. Marcar cambios

Llamar `setIsDirty(true)` en cada handler que modifique el formulario.
Nunca llamarlo al inicializar/cargar datos desde la DB.

### 4. Dialog con cierre controlado

```tsx
<Dialog
  open={isOpen}
  onOpenChange={(next) => { if (next) setIsOpen(true); else handleCloseRequest(); }}
>
  <DialogContent
    onInteractOutside={(e) => { e.preventDefault(); handleCloseRequest(); }}
    onEscapeKeyDown={(e) => { e.preventDefault(); handleCloseRequest(); }}
  >
    ...
    <Button variant="outline" onClick={handleCloseRequest}>Cancelar</Button>
  </DialogContent>
</Dialog>

<ConfirmCloseDialog
  open={confirmClose}
  title="..."
  description="..."
  onConfirm={doClose}
  onCancel={() => setConfirmClose(false)}
/>
```

> `onInteractOutside` y `onEscapeKeyDown` deben hacer `e.preventDefault()` para que
> el Dialog no se cierre solo — toda la lógica de cierre pasa por `handleCloseRequest`.

### 5. Limpiar en onSuccess de la mutación

```tsx
onSuccess: () => {
  toast.success("...");
  doClose(); // no solo setIsOpen(false)
},
```

## Implementaciones de referencia

- `src/pages/admin/stock/components/lotBtns/EditLotData.tsx`
- `src/components/admin/transformation/Transformation.tsx`

## Cuándo usar

- El modal tiene campos editables que se persisten con una acción explícita (guardar, confirmar).
- El usuario puede cerrar el modal por múltiples vías (botón, Escape, click afuera).

## Cuándo NO usar

- Modales de solo lectura o de confirmación simple (no hay estado editable).
- Formularios que se guardan automáticamente (auto-save).
