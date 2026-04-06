# Unified Product/Presentation Manager Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Unify product creation/editing and presentation creation/editing into a single `ProductPresentationManager` component, replacing the separate `productCreator.tsx` and `CreateProductPresentation`/`EditProductPresentation` from `productPresentationSelector.tsx`.

**Architecture:** New compound component at `src/components/admin/productPresentation/ProductPresentationManager.tsx` — a Dialog (create) and a Sheet (edit) that handle a product + its N presentations in one form. The sidebar "Producto" and "Envase de Producto" items are replaced by a single "Producto/Envase" entry using the new manager. `addLotBtn.tsx`'s popover edit buttons are replaced by the new `EditProductPresentationManagerSheet`.

**Tech Stack:** React, TypeScript, TanStack Query (useMutation/useQueryClient), react-hook-form, Zod, shadcn/ui (Dialog, Sheet, Button, Input, Label, RadioGroup, Collapsible), existing selector compounds (BrandSelectorRoot, CategorySelectorRoot, SubCategorySelectorRoot, IvaSelectorRoot), Supabase service functions.

---

## File Map

| Action | File |
|--------|------|
| **Create** | `src/components/admin/productPresentation/ProductPresentationManager.tsx` |
| **Modify** | `src/components/admin/sidebar/AppSidebar.tsx` |
| **Modify** | `src/pages/admin/stock/components/lotBtns/addLotBtn.tsx` |
| **Deprecate** (add `// @deprecated` comment, do NOT delete) | `src/components/admin/creator/productCreator.tsx` |
| **Deprecate** (add `// @deprecated` on `CreateProductPresentation` and `EditProductPresentation`) | `src/components/admin/selectors/productPresentationSelector.tsx` |

---

## Task 1: Types for the form

**Files:**
- Create: `src/components/admin/productPresentation/types.ts`

- [ ] **Step 1: Write the types file**

```typescript
// src/components/admin/productPresentation/types.ts
import type { SellType, SellUnit } from "@/types";

export interface PresentationFormData {
  // undefined means "new" (no id yet), number means "existing"
  product_presentation_id: number | undefined;
  product_presentation_name: string;
  short_code: number | null;
  sell_unit: SellUnit;
  sell_type: SellType;
  bulk_quantity_equivalence: number | null;
  auto_stock_calc: boolean;
}

export interface ProductPresentationFormValues {
  // Product fields
  product_name: string;
  brand_id: number | null;
  category_id: number | null;
  sub_category_id: number | null;
  iva_id: number | null;
  // Advanced
  barcode: number | null;
  product_description: string | null;
  observations: string | null;
  tags: string[] | null;
  // Presentations
  presentations: PresentationFormData[];
}

export const defaultPresentation = (): PresentationFormData => ({
  product_presentation_id: undefined,
  product_presentation_name: "",
  short_code: null,
  sell_unit: "BY_UNIT",
  sell_type: "MINOR",
  bulk_quantity_equivalence: null,
  auto_stock_calc: true,
});

export const defaultFormValues = (): ProductPresentationFormValues => ({
  product_name: "",
  brand_id: null,
  category_id: null,
  sub_category_id: null,
  iva_id: null,
  barcode: null,
  product_description: null,
  observations: null,
  tags: null,
  presentations: [defaultPresentation()],
});
```

```

---

## Task 2: Presentation card sub-component

**Files:**
- Create: `src/components/admin/productPresentation/PresentationFormCard.tsx`

- [ ] **Step 1: Write the component**

```tsx
// src/components/admin/productPresentation/PresentationFormCard.tsx
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Trash2 } from "lucide-react";
import type { PresentationFormData } from "./types";

interface PresentationFormCardProps {
  index: number;
  data: PresentationFormData;
  onChange: (index: number, updated: PresentationFormData) => void;
  onRemove: (index: number) => void;
  canRemove: boolean;
  disabled?: boolean;
}

export function PresentationFormCard({
  index,
  data,
  onChange,
  onRemove,
  canRemove,
  disabled = false,
}: PresentationFormCardProps) {
  const id = `pp-${index}`;
  const set = (patch: Partial<PresentationFormData>) =>
    onChange(index, { ...data, ...patch });

  return (
    <div className="border border-gray-200 rounded-lg p-4 flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-muted-foreground">
          Envase {index + 1}
          {data.product_presentation_id ? ` (existente)` : ""}
        </span>
        {canRemove && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            disabled={disabled}
            onClick={() => onRemove(index)}
            className="text-destructive hover:text-destructive h-7 w-7"
          >
            <Trash2 className="w-4 h-4" />
          </Button>
        )}
      </div>

      <div className="flex flex-col gap-1">
        <Label htmlFor={`${id}-name`}>Nombre *</Label>
        <Input
          id={`${id}-name`}
          value={data.product_presentation_name}
          disabled={disabled}
          onChange={(e) => set({ product_presentation_name: e.target.value })}
          placeholder="Ej: Caja x12"
        />
      </div>

      <div className="flex gap-4">
        <div className="flex flex-col gap-1 w-28">
          <Label htmlFor={`${id}-code`}>Código corto</Label>
          <Input
            id={`${id}-code`}
            type="number"
            value={data.short_code === null ? "" : String(data.short_code)}
            disabled={disabled}
            onChange={(e) =>
              set({ short_code: e.target.value === "" ? null : Number(e.target.value) })
            }
            placeholder="---"
          />
        </div>
        <div className="flex flex-col gap-1 flex-1">
          <Label htmlFor={`${id}-bulk`}>Conformación del envase</Label>
          <Input
            id={`${id}-bulk`}
            type="number"
            value={data.bulk_quantity_equivalence === null ? "" : String(data.bulk_quantity_equivalence)}
            disabled={disabled}
            onChange={(e) =>
              set({
                bulk_quantity_equivalence:
                  e.target.value === "" ? null : Number(e.target.value),
              })
            }
            placeholder="Unidades/kg por envase"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="flex flex-col gap-1">
          <Label>Tipo de venta</Label>
          <RadioGroup
            value={data.sell_type}
            onValueChange={(v) => set({ sell_type: v as PresentationFormData["sell_type"] })}
            disabled={disabled}
          >
            <div className="flex items-center gap-2">
              <RadioGroupItem value="MINOR" id={`${id}-minor`} />
              <Label htmlFor={`${id}-minor`} className="font-normal">Minorista</Label>
            </div>
            <div className="flex items-center gap-2">
              <RadioGroupItem value="MAYOR" id={`${id}-mayor`} />
              <Label htmlFor={`${id}-mayor`} className="font-normal">Mayorista</Label>
            </div>
          </RadioGroup>
        </div>

        <div className="flex flex-col gap-1">
          <Label>Unidad de venta</Label>
          <RadioGroup
            value={data.sell_unit}
            onValueChange={(v) => set({ sell_unit: v as PresentationFormData["sell_unit"] })}
            disabled={disabled}
          >
            <div className="flex items-center gap-2">
              <RadioGroupItem value="BY_UNIT" id={`${id}-unit`} />
              <Label htmlFor={`${id}-unit`} className="font-normal">Por unidad</Label>
            </div>
            <div className="flex items-center gap-2">
              <RadioGroupItem value="BY_WEIGHT" id={`${id}-weight`} />
              <Label htmlFor={`${id}-weight`} className="font-normal">Por peso</Label>
            </div>
          </RadioGroup>
        </div>
      </div>

      <div className="flex flex-col gap-1">
        <Label>Cálculo de stock</Label>
        <RadioGroup
          value={data.auto_stock_calc ? "true" : "false"}
          onValueChange={(v) => set({ auto_stock_calc: v === "true" })}
          disabled={disabled}
        >
          <div className="flex items-center gap-2">
            <RadioGroupItem value="true" id={`${id}-auto`} />
            <Label htmlFor={`${id}-auto`} className="font-normal">
              Automático (stock base ÷ conformación del envase)
            </Label>
          </div>
          <div className="flex items-center gap-2">
            <RadioGroupItem value="false" id={`${id}-manual`} />
            <Label htmlFor={`${id}-manual`} className="font-normal">
              Explícito (fracción con costo)
            </Label>
          </div>
        </RadioGroup>
      </div>
    </div>
  );
}
```

```

---

## Task 3: Shared form body component

The form body (product fields + presentations list) is shared between the Dialog (create) and the Sheet (edit), so it lives in its own component.

**Files:**
- Create: `src/components/admin/productPresentation/ProductPresentationFormBody.tsx`

- [ ] **Step 1: Write the component**

```tsx
// src/components/admin/productPresentation/ProductPresentationFormBody.tsx
import { Button } from "@/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ChevronDown, Plus } from "lucide-react";
import { useState } from "react";
import {
  BrandSelectorRoot,
  CancelBrandSelection,
  CreateBrand,
  SelectBrand,
  UpdateBrandSelection,
} from "../selectors/brandSelector";
import {
  CancelCategorySelection,
  CategorySelectorRoot,
  CreateCategory,
  SelectCategory,
} from "../selectors/categorySelector";
import {
  CancelIvaSelection,
  IvaSelectorRoot,
  SelectIva,
} from "../selectors/ivaSelector";
import {
  CancelSubCategorySelection,
  CreateSubCategory,
  SelectSubCategory,
  SubCategorySelectorRoot,
} from "../selectors/subCategorySelector";
import { PresentationFormCard } from "./PresentationFormCard";
import { defaultPresentation, type ProductPresentationFormValues } from "./types";
import type { Iva } from "@/types/iva";

interface ProductPresentationFormBodyProps {
  values: ProductPresentationFormValues;
  onChange: (updated: ProductPresentationFormValues) => void;
  ivaSelected: Iva | null;
  onIvaChange: (iva: Iva | null) => void;
  disabled?: boolean;
}

export function ProductPresentationFormBody({
  values,
  onChange,
  ivaSelected,
  onIvaChange,
  disabled = false,
}: ProductPresentationFormBodyProps) {
  const [advancedOpen, setAdvancedOpen] = useState(false);

  const set = (patch: Partial<ProductPresentationFormValues>) =>
    onChange({ ...values, ...patch });

  const handlePresentationChange = (
    index: number,
    updated: ProductPresentationFormValues["presentations"][number]
  ) => {
    const presentations = [...values.presentations];
    presentations[index] = updated;
    set({ presentations });
  };

  const handleAddPresentation = () =>
    set({ presentations: [...values.presentations, defaultPresentation()] });

  const handleRemovePresentation = (index: number) => {
    const presentations = values.presentations.filter((_, i) => i !== index);
    set({ presentations });
  };

  return (
    <div className="flex flex-col gap-4">
      {/* ── Producto ── */}
      <div className="flex flex-col gap-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Producto
        </p>

        <div className="flex flex-col gap-1">
          <Label>Nombre *</Label>
          <Input
            value={values.product_name}
            disabled={disabled}
            onChange={(e) => set({ product_name: e.target.value })}
            placeholder="Nombre del producto"
          />
        </div>

        <div className="flex flex-col gap-1">
          <Label>Marca</Label>
          <BrandSelectorRoot
            value={values.brand_id?.toString() ?? ""}
            onChange={(brandId) => set({ brand_id: brandId ? Number(brandId) : null })}
          >
            <SelectBrand />
            <CreateBrand />
            {values.brand_id ? <CancelBrandSelection /> : null}
            {values.brand_id ? <UpdateBrandSelection /> : null}
          </BrandSelectorRoot>
        </div>

        <div className="flex flex-col gap-1">
          <Label>Rubro</Label>
          <CategorySelectorRoot
            value={values.category_id}
            onChange={(v) => set({ category_id: v ? Number(v) : null })}
          >
            <SelectCategory />
            <CreateCategory />
            {values.category_id ? <CancelCategorySelection /> : null}
          </CategorySelectorRoot>
        </div>

        <div className="flex flex-col gap-1">
          <Label>Subcategoría</Label>
          <SubCategorySelectorRoot
            value={values.sub_category_id}
            onChange={(v) => set({ sub_category_id: v ? Number(v) : null })}
          >
            <SelectSubCategory />
            <CreateSubCategory />
            {values.sub_category_id ? <CancelSubCategorySelection /> : null}
          </SubCategorySelectorRoot>
        </div>

        <div className="flex flex-col gap-1">
          <Label>IVA</Label>
          <IvaSelectorRoot
            value={ivaSelected}
            onChange={(iva) => {
              onIvaChange(iva);
              set({ iva_id: iva?.iva_id ?? null });
            }}
          >
            <SelectIva />
            {ivaSelected ? <CancelIvaSelection /> : null}
          </IvaSelectorRoot>
        </div>

        {/* Advanced */}
        <Collapsible open={advancedOpen} onOpenChange={setAdvancedOpen}>
          <CollapsibleTrigger asChild>
            <button
              type="button"
              className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              <ChevronDown
                className={`w-3 h-3 transition-transform ${advancedOpen ? "rotate-180" : ""}`}
              />
              {advancedOpen ? "Ocultar avanzado" : "Mostrar avanzado"}
            </button>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <div className="flex flex-col gap-3 mt-3">
              <div className="flex flex-col gap-1">
                <Label>Código de barras</Label>
                <Input
                  type="number"
                  value={values.barcode === null ? "" : String(values.barcode)}
                  disabled={disabled}
                  onChange={(e) =>
                    set({ barcode: e.target.value === "" ? null : Number(e.target.value) })
                  }
                  placeholder="Código de barras"
                />
              </div>
              <div className="flex flex-col gap-1">
                <Label>Descripción</Label>
                <Textarea
                  value={values.product_description ?? ""}
                  disabled={disabled}
                  onChange={(e) =>
                    set({ product_description: e.target.value || null })
                  }
                  placeholder="Descripción del producto"
                  rows={2}
                />
              </div>
              <div className="flex flex-col gap-1">
                <Label>Observaciones</Label>
                <Textarea
                  value={values.observations ?? ""}
                  disabled={disabled}
                  onChange={(e) => set({ observations: e.target.value || null })}
                  placeholder="Observaciones internas"
                  rows={2}
                />
              </div>
            </div>
          </CollapsibleContent>
        </Collapsible>
      </div>

      {/* ── Envases ── */}
      <div className="flex flex-col gap-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Envases
        </p>

        {values.presentations.map((p, i) => (
          <PresentationFormCard
            key={p.product_presentation_id ?? `new-${i}`}
            index={i}
            data={p}
            onChange={handlePresentationChange}
            onRemove={handleRemovePresentation}
            canRemove={values.presentations.length > 1}
            disabled={disabled}
          />
        ))}

        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled}
          onClick={handleAddPresentation}
          className="self-start"
        >
          <Plus className="w-4 h-4 mr-1" />
          Agregar envase
        </Button>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Check that `Collapsible` is installed** — it is part of shadcn/ui. Verify:

```bash
grep -r "Collapsible" src/components/ui/ | head -3
```

If not found, install it:
```bash
npx shadcn@latest add collapsible
```

```

---

## Task 4: Main manager component (Dialog create + Sheet edit)

**Files:**
- Create: `src/components/admin/productPresentation/ProductPresentationManager.tsx`

- [ ] **Step 1: Write the component**

```tsx
// src/components/admin/productPresentation/ProductPresentationManager.tsx
/* eslint-disable @typescript-eslint/no-explicit-any */
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { SidebarMenuButton } from "@/components/ui/sidebar";
import { useInvalidateStockQueries } from "@/hooks/useInvalidateStockQueries";
import {
  createProductPresentation,
  updateProductPresentation,
} from "@/service/productPresentations";
import { createProduct, updateProduct } from "@/service/products";
import type { ProductPresentation } from "@/types/productPresentation";
import type { Product } from "@/types/products";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Pencil, PlusCircle } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ProductPresentationFormBody } from "./ProductPresentationFormBody";
import {
  defaultFormValues,
  type ProductPresentationFormValues,
} from "./types";
import type { Iva } from "@/types/iva";

// ─── helpers ────────────────────────────────────────────────────────────────

function isFormValid(values: ProductPresentationFormValues): boolean {
  if (!values.product_name.trim()) return false;
  return values.presentations.every(
    (p) => p.product_presentation_name.trim() !== ""
  );
}

// ─── Create Dialog ──────────────────────────────────────────────────────────

interface CreateProps {
  isShortCut?: boolean;
  disabled?: boolean;
  /** Called with the newly created product after all presentations are saved */
  onCreated?: (product: Product) => void;
}

export function CreateProductPresentationManager({
  isShortCut = false,
  disabled = false,
  onCreated,
}: CreateProps) {
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<ProductPresentationFormValues>(
    defaultFormValues()
  );
  const [ivaSelected, setIvaSelected] = useState<Iva | null>(null);

  const queryClient = useQueryClient();
  const invalidateStock = useInvalidateStockQueries();

  const mutation = useMutation({
    mutationFn: async () => {
      // 1. Create product
      const product = await createProduct({
        product_name: values.product_name,
        brand_id: values.brand_id,
        category_id: values.category_id,
        sub_category_id: values.sub_category_id,
        iva_id: values.iva_id,
        barcode: values.barcode,
        product_description: values.product_description,
        observations: values.observations,
        tags: values.tags,
        short_code: null,
        public_image_id: null,
        allow_stock_control: false,
        lot_control: false,
        observations: values.observations,
      } as any);

      // 2. Create all presentations in sequence
      for (const p of values.presentations) {
        await createProductPresentation(
          p.product_presentation_name,
          p.short_code,
          product.product_id,
          p.bulk_quantity_equivalence,
          p.sell_type,
          p.sell_unit,
          p.auto_stock_calc
        );
      }

      return product as Product;
    },
    onSuccess: (product) => {
      queryClient.invalidateQueries({ queryKey: ["product_presentations"] });
      invalidateStock();
      onCreated?.(product);
      setOpen(false);
      setValues(defaultFormValues());
      setIvaSelected(null);
      toast("Producto y envases creados", { icon: "✅" });
    },
    onError: (error: any) => {
      toast(error.message, { icon: "⚠️" });
    },
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {isShortCut ? (
          <SidebarMenuButton>Producto/Envase</SidebarMenuButton>
        ) : (
          <Button
            size="icon"
            variant="outline"
            disabled={disabled}
            className="border border-gray-200"
          >
            <PlusCircle className="w-5 h-5" />
          </Button>
        )}
      </DialogTrigger>

      <DialogContent className="sm:max-w-[540px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Crear producto y envase</DialogTitle>
        </DialogHeader>

        <ProductPresentationFormBody
          values={values}
          onChange={setValues}
          ivaSelected={ivaSelected}
          onIvaChange={setIvaSelected}
          disabled={mutation.isLoading}
        />

        <DialogFooter>
          <Button
            variant="outline"
            disabled={mutation.isLoading}
            onClick={() => setOpen(false)}
          >
            Cancelar
          </Button>
          <Button
            disabled={mutation.isLoading || !isFormValid(values)}
            onClick={() => mutation.mutate()}
          >
            {mutation.isLoading ? "Creando..." : "Crear"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Edit Sheet ──────────────────────────────────────────────────────────────

interface EditProps {
  product: Product;
  presentations: Partial<ProductPresentation>[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUpdated: (product: Product, presentations: Partial<ProductPresentation>[]) => void;
  disabled?: boolean;
}

export function EditProductPresentationManagerSheet({
  product,
  presentations,
  open,
  onOpenChange,
  onUpdated,
  disabled = false,
}: EditProps) {
  const buildInitialValues = (): ProductPresentationFormValues => ({
    product_name: product.product_name ?? "",
    brand_id: product.brand_id ?? null,
    category_id: product.category_id ?? null,
    sub_category_id: product.sub_category_id ?? null,
    iva_id: product.iva_id ?? null,
    barcode: product.barcode ?? null,
    product_description: product.product_description ?? null,
    observations: product.observations ?? null,
    tags: product.tags ?? null,
    presentations: presentations.map((p) => ({
      product_presentation_id: p.product_presentation_id ?? undefined,
      product_presentation_name: p.product_presentation_name ?? "",
      short_code: p.short_code ?? null,
      sell_unit: p.sell_unit ?? "BY_UNIT",
      sell_type: (p as any).sell_type ?? "MINOR",
      bulk_quantity_equivalence: p.bulk_quantity_equivalence ?? null,
      auto_stock_calc: (p as any).auto_stock_calc ?? true,
    })),
  });

  const [values, setValues] = useState<ProductPresentationFormValues>(
    buildInitialValues
  );
  const [ivaSelected, setIvaSelected] = useState<Iva | null>(null);

  const queryClient = useQueryClient();
  const invalidateStock = useInvalidateStockQueries();

  // Reset form when the sheet opens with fresh data
  const handleOpenChange = (next: boolean) => {
    if (next) {
      setValues(buildInitialValues());
      setIvaSelected(null);
    }
    onOpenChange(next);
  };

  const mutation = useMutation({
    mutationFn: async () => {
      // 1. Update product
      await updateProduct(product.product_id!, {
        product_name: values.product_name,
        brand_id: values.brand_id,
        category_id: values.category_id,
        sub_category_id: values.sub_category_id,
        iva_id: values.iva_id,
        barcode: values.barcode,
        product_description: values.product_description,
        observations: values.observations,
        tags: values.tags,
      });

      // 2. For each presentation: update existing, create new
      for (const p of values.presentations) {
        if (p.product_presentation_id !== undefined) {
          await updateProductPresentation(p.product_presentation_id, {
            product_presentation_name: p.product_presentation_name,
            short_code: p.short_code,
            bulk_quantity_equivalence: p.bulk_quantity_equivalence,
            sell_type: p.sell_type,
            sell_unit: p.sell_unit,
            auto_stock_calc: p.auto_stock_calc,
          });
        } else {
          await createProductPresentation(
            p.product_presentation_name,
            p.short_code,
            product.product_id!,
            p.bulk_quantity_equivalence,
            p.sell_type,
            p.sell_unit,
            p.auto_stock_calc
          );
        }
      }

      return {
        product: { ...product, ...values } as Product,
        updatedPresentations: values.presentations as Partial<ProductPresentation>[],
      };
    },
    onSuccess: ({ product: updatedProduct, updatedPresentations }) => {
      queryClient.invalidateQueries({
        queryKey: ["product_presentations", product.product_id],
      });
      invalidateStock();
      onUpdated(updatedProduct, updatedPresentations);
      onOpenChange(false);
      toast("Producto actualizado", { icon: "✅" });
    },
    onError: (error: any) => {
      toast(error.message, { icon: "⚠️" });
    },
  });

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetContent side="right" className="sm:max-w-[540px] overflow-y-auto">
        <SheetHeader>
          <SheetTitle>Editar producto y envases</SheetTitle>
        </SheetHeader>

        <div className="mt-4">
          <ProductPresentationFormBody
            values={values}
            onChange={setValues}
            ivaSelected={ivaSelected}
            onIvaChange={setIvaSelected}
            disabled={mutation.isLoading || disabled}
          />
        </div>

        <SheetFooter className="mt-6">
          <SheetClose asChild>
            <Button variant="outline" disabled={mutation.isLoading}>
              Cancelar
            </Button>
          </SheetClose>
          <Button
            disabled={mutation.isLoading || !isFormValid(values)}
            onClick={() => mutation.mutate()}
          >
            {mutation.isLoading ? "Guardando..." : "Guardar cambios"}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

// ─── Inline Edit trigger (for use next to combo selector) ────────────────────

interface InlineEditProps {
  product: Product;
  presentations: Partial<ProductPresentation>[];
  onUpdated: (product: Product, presentations: Partial<ProductPresentation>[]) => void;
  disabled?: boolean;
}

export function EditProductPresentationManagerTrigger({
  product,
  presentations,
  onUpdated,
  disabled = false,
}: InlineEditProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        size="icon"
        variant="outline"
        disabled={disabled || !product.product_id}
        className="border border-gray-200 shrink-0"
        onClick={() => setOpen(true)}
      >
        <Pencil className="w-4 h-4" />
      </Button>
      <EditProductPresentationManagerSheet
        product={product}
        presentations={presentations}
        open={open}
        onOpenChange={setOpen}
        onUpdated={onUpdated}
        disabled={disabled}
      />
    </>
  );
}
```

- [ ] **Step 2: Check TypeScript compiles**

```bash
npx tsc --noEmit 2>&1 | head -40
```

Fix any type errors before continuing. Common fix: the `createProduct` service returns `{ data: Product }` in some call paths — check `src/service/products.tsx:224` and match the return type.

```

---

## Task 5: Update AppSidebar — replace "Producto" + "Envase de Producto" with "Producto/Envase"

**Files:**
- Modify: `src/components/admin/sidebar/AppSidebar.tsx`

- [ ] **Step 1: Read the current sidebar file lines 25-125**

Check current imports and MENU_ITEMS entries for "Producto" (line ~118) and "Envase de Producto" (line ~85).

- [ ] **Step 2: Add import for new manager**

In `AppSidebar.tsx`, add after existing imports:
```tsx
import { CreateProductPresentationManager } from "../productPresentation/ProductPresentationManager";
```

- [ ] **Step 3: Remove the two old entries and add the unified one**

Replace the `"Envase de Producto"` entry (approx lines 84-94):
```tsx
{
  title: "Envase de Producto",
  type: "button",
  children: <ProductPresentationSelectorRoot
    locationId={null}
    productId={null}
    disabled={false}
    value={null} onChange={() => { }}>
    <CreateProductPresentation isShortCut={true} />
  </ProductPresentationSelectorRoot>
},
```

And the `"Producto"` entry (approx lines 117-123):
```tsx
{
  title: "Producto",
  type: "button",
  children:
    <CreateProductCreator isShortCut={true} onChange={() => { }} />
  ,
},
```

With a single unified entry:
```tsx
{
  title: "Producto/Envase",
  type: "button",
  children: <CreateProductPresentationManager isShortCut={true} />,
},
```

- [ ] **Step 4: Remove unused imports** (if `CreateProductCreator`, `CreateProductPresentation`, `ProductPresentationSelectorRoot` are no longer used elsewhere in this file, remove those import lines).

- [ ] **Step 5: Check TypeScript compiles**

```bash
npx tsc --noEmit 2>&1 | head -40
```

```

---

## Task 6: Update addLotBtn.tsx — replace ProductEditSheet + ProductPresentationEditSheet with unified manager

**Files:**
- Modify: `src/pages/admin/stock/components/lotBtns/addLotBtn.tsx`

Currently `addLotBtn.tsx` has:
- `ProductEditSheet` (imported from `src/components/admin/stock/productEditSheet`)
- `ProductPresentationEditSheet` (imported from `src/components/admin/stock/productPresentationEditSheet`)
- A `Popover` with two buttons: "Modificar producto" / "Modificar presentación"

These are replaced by `EditProductPresentationManagerTrigger`.

- [ ] **Step 1: Read the file around line 29-30 and lines 299-360**

Confirm current import locations and usage.

- [ ] **Step 2: Add new import, remove old ones**

Remove:
```tsx
import { ProductEditSheet } from "../../../../../components/admin/stock/productEditSheet";
import { ProductPresentationEditSheet } from "../../../../../components/admin/stock/productPresentationEditSheet";
```

Add:
```tsx
import { EditProductPresentationManagerTrigger } from "../../../../../components/admin/productPresentation/ProductPresentationManager";
```

- [ ] **Step 3: Remove old state variables**

Remove `openProductEdit`, `openPresentationEdit`, `openEditPopover` state variables and their `useState` calls.

- [ ] **Step 4: Replace the Popover + ProductEditSheet + ProductPresentationEditSheet block**

Find the block (approx lines 316-354):
```tsx
<Popover open={openEditPopover} onOpenChange={setOpenEditPopover}>
  ...
</Popover>

<ProductEditSheet ... />
<ProductPresentationEditSheet ... />
```

Replace with:
```tsx
<EditProductPresentationManagerTrigger
  product={selectedProduct}
  presentations={selectedProduct.product_presentations ?? (selectedProductPresentation ? [selectedProductPresentation] : [])}
  onUpdated={(updatedProduct, updatedPresentations) => {
    setSelectedProduct(updatedProduct);
    const matched = updatedPresentations.find(
      (p) => p.product_presentation_id === selectedProductPresentation?.product_presentation_id
    );
    if (matched) setSelectedProductPresentation(matched);
  }}
  disabled={!selectedProduct.product_id}
/>
```

- [ ] **Step 5: Remove unused imports** — `Popover`, `PopoverContent`, `PopoverTrigger` (only if no longer used elsewhere in the file).

- [ ] **Step 6: Check TypeScript compiles**

```bash
npx tsc --noEmit 2>&1 | head -40
```

```

---

## Task 7: Deprecate old components

**Files:**
- Modify: `src/components/admin/creator/productCreator.tsx`
- Modify: `src/components/admin/selectors/productPresentationSelector.tsx`

- [ ] **Step 1: Add deprecation comment to productCreator.tsx**

At line 1, add:
```tsx
// @deprecated Use CreateProductPresentationManager from @/components/admin/productPresentation/ProductPresentationManager instead
```

- [ ] **Step 2: Add deprecation comments to productPresentationSelector.tsx**

At line 282 (before `const CreateProductPresentation`), add:
```tsx
// @deprecated Use CreateProductPresentationManager instead
```

At line 491 (before `const EditProductPresentation`), add:
```tsx
// @deprecated Use EditProductPresentationManagerSheet instead
```

```

---

## Task 8: Manual smoke test

- [ ] **Step 1: Start dev server**

```bash
npm run dev
```

- [ ] **Step 2: Test create from sidebar**
  - Open sidebar → "Precarga" → click "Producto/Envase"
  - Fill product name + at least one envase name → click Crear
  - Verify toast "Producto y envases creados"
  - Open addLotBtn and search for the new product via combo selector — it should appear

- [ ] **Step 3: Test create with multiple presentations**
  - Open the manager → fill product → click "+ Agregar envase" → fill both → Crear
  - Verify both presentations appear in the combo selector search

- [ ] **Step 4: Test edit from addLotBtn**
  - Select a product in addLotBtn
  - Click the pencil icon → Sheet opens with pre-filled data
  - Edit product name and one presentation → Guardar cambios
  - Verify the combo selector reflects the updated name

- [ ] **Step 5: Check TypeScript and lint**

```bash
npx tsc --noEmit && npm run lint
```

Fix any errors.

