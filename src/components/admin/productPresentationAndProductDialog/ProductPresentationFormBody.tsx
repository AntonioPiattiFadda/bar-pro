import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Plus } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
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
  onShortCodeConflict: (index: number, hasConflict: boolean) => void;
  ivaSelected: Iva | null;
  onIvaChange: (iva: Iva | null) => void;
  disabled?: boolean;
}

export function ProductPresentationFormBody({
  values,
  onChange,
  onShortCodeConflict,
  ivaSelected,
  onIvaChange,
  disabled = false,
}: ProductPresentationFormBodyProps) {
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

  const handleMovePresentation = (index: number, direction: -1 | 1) => {
    const presentations = [...values.presentations];
    const target = index + direction;
    [presentations[index], presentations[target]] = [presentations[target], presentations[index]];
    set({ presentations });
  };

  return (
    <div className="flex flex-col gap-6">

      {/* ── Producto — grid 3 columnas ── */}
      <div className="flex flex-col gap-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Producto
        </p>

        {/* Fila 1: nombre | rubro | subcategoría */}
        <div className="grid grid-cols-3 gap-4">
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
            <Label>Rubro</Label>
            <CategorySelectorRoot
              value={values.category_id}
              onChange={(v) => set({ category_id: v })}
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
              onChange={(v) => set({ sub_category_id: v })}
            >
              <SelectSubCategory />
              <CreateSubCategory />
              {values.sub_category_id ? <CancelSubCategorySelection /> : null}
            </SubCategorySelectorRoot>
          </div>
        </div>

        {/* Fila 2: marca | IVA | código de barras */}
        <div className="grid grid-cols-3 gap-4">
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
        </div>

        {/* Fila 3: descripción | observaciones */}
        <div className="grid grid-cols-2 gap-4">
          <div className="flex flex-col gap-1">
            <Label>Descripción</Label>
            <Textarea
              value={values.product_description ?? ""}
              disabled={disabled}
              onChange={(e) => set({ product_description: e.target.value || null })}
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
      </div>

      {/* ── Envases — grid 2 columnas ── */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Envases
          </p>
        </div>

        {/* Leyenda */}
        <div className="flex items-center gap-4 text-xs text-muted-foreground">
          <div className="flex items-center gap-1.5">
            <div className="w-3 h-3 rounded-sm bg-blue-200 border border-blue-400" />
            <span>Comparten el stock base (cálculo automático)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-3 h-3 rounded-sm bg-orange-200 border border-orange-400" />
            <span>Stock independiente (cálculo explícito)</span>
          </div>
        </div>

        <AnimatePresence initial={false}>
          <div className="flex flex-col gap-4">
            {values.presentations.map((p, i) => (
              <motion.div
                key={p.framerMotionAnimationId}
                layout
                transition={{ type: "spring", stiffness: 400, damping: 30 }}
              >
                <PresentationFormCard
                  index={i}
                  data={p}
                  onChange={handlePresentationChange}
                  onRemove={handleRemovePresentation}
                  onMoveUp={(idx) => handleMovePresentation(idx, -1)}
                  onMoveDown={(idx) => handleMovePresentation(idx, 1)}
                  onShortCodeConflict={onShortCodeConflict}
                  canMoveUp={i > 0}
                  canMoveDown={i < values.presentations.length - 1}
                  canRemove={values.presentations.length > 1}
                  disabled={disabled}
                />
              </motion.div>
            ))}
          </div>
        </AnimatePresence>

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
