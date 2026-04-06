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
import { ConfirmCloseDialog } from "@/components/ui/confirm-close-dialog";
import { SidebarMenuButton } from "@/components/ui/sidebar";
import { useInvalidateStockQueries } from "@/hooks/useInvalidateStockQueries";
import {
  getProductPresentations,
  rpcUpdateProductWithPresentations,
} from "@/service/productPresentations";
import { getProduct } from "@/service/products";
import type { ProductPresentation } from "@/types/productPresentation";
import type { Product } from "@/types/products";
import type { Iva } from "@/types/iva";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Pencil, PlusCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ProductPresentationFormBody } from "./ProductPresentationFormBody";
import {
  defaultFormValues,
  type ProductPresentationFormValues,
} from "./types";
import { ProductSelectorRoot, SelectProduct, CreateProduct } from "@/components/admin/selectors/productSelector";
import { emptyProduct } from "@/components/admin/emptyFormData";

// ─── helpers ────────────────────────────────────────────────────────────────

function getValidationErrors(values: ProductPresentationFormValues): string[] {
  const errors: string[] = [];
  if (!values.product_name.trim()) errors.push("Nombre del producto es requerido");
  if (values.presentations.length === 0) errors.push("El producto debe tener al menos un envase");
  values.presentations.forEach((p, i) => {
    if (!p.product_presentation_name.trim())
      errors.push(`Envase ${i + 1}: nombre del envase es requerido`);
  });
  return errors;
}

function buildFormValues(
  product: Product,
  presentations: Partial<ProductPresentation>[]
): ProductPresentationFormValues {
  return {
    product_name: product.product_name ?? "",
    brand_id: product.brand_id ?? null,
    category_id: product.category_id ?? null,
    sub_category_id: product.sub_category_id ?? null,
    iva_id: product.iva_id ?? null,
    barcode: product.barcode ?? null,
    product_description: product.product_description ?? null,
    observations: product.observations ?? null,
    tags: product.tags ?? null,
    presentations: presentations
      .slice()
      .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
      .map((p, i) => ({
        product_presentation_id: p.product_presentation_id ?? undefined,
        framerMotionAnimationId: crypto.randomUUID(),
        sort_order: i,
        product_presentation_name: p.product_presentation_name ?? "",
        short_code: p.short_code ?? null,
        sell_unit: p.sell_unit ?? "BY_UNIT",
        sell_type: p.sell_type ?? "MINOR",
        bulk_quantity_equivalence: p.bulk_quantity_equivalence ?? null,
        auto_stock_calc: p.auto_stock_calc ?? true,
      })),
  };
}

// ─── Inner form (mounts only when dialog is open) ───────────────────────────

interface FormProps {
  productPresentationId: number | null;
  productId: number | null;
  isEditProp?: boolean;
  onClose: () => void;
  onSuccess?: (productId: number) => void;
}

function ProductPresentationManagerForm({
  productPresentationId,
  productId,
  isEditProp: isEditPropOverride,
  onClose,
  onSuccess,
}: FormProps) {
  const isEditProp = isEditPropOverride ?? (productPresentationId != null || productId != null);
  const [isDirty, setIsDirty] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const [values, setValues] = useState<ProductPresentationFormValues>(defaultFormValues());
  const [ivaSelected, setIvaSelected] = useState<Iva | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [isRecentlyCreated, setIsRecentlyCreated] = useState(false);
  const [shortCodeConflicts, setShortCodeConflicts] = useState<Set<number>>(new Set());

  const queryClient = useQueryClient();
  const invalidateStock = useInvalidateStockQueries();

  // ── initial load when opened in edit mode via prop ───────────────────────
  const { data: initialProductData } = useQuery({
    queryKey: ["ppm-initial", productPresentationId, productId],
    queryFn: async () => {
      if (productId != null) {
        const { product } = await getProduct(productId);
        return product as Product;
      }
      const { presentation } = await (
        await import("@/service/productPresentations")
      ).getProductPresentation(productPresentationId!);
      const { product } = await getProduct(presentation.product_id as number);
      return product as Product;
    },
    enabled: isEditProp && selectedProduct == null,
    staleTime: 0,
  });

  useEffect(() => {
    if (initialProductData && selectedProduct == null) {
      setSelectedProduct(initialProductData);
    }
  }, [initialProductData]);

  // ── fetch presentations whenever selectedProduct changes ──────────────────
  const { data: presentationsData } = useQuery({
    queryKey: ["ppm-presentations", selectedProduct?.product_id],
    queryFn: async () => {
      const data = await getProductPresentations(selectedProduct!.product_id as number);
      return (data ?? []) as unknown as ProductPresentation[];
    },
    enabled: selectedProduct?.product_id != null,
    staleTime: 0,
  });

  useEffect(() => {
    if (selectedProduct && presentationsData !== undefined) {
      setValues(buildFormValues(selectedProduct, presentationsData));
      setIsDirty(false);
    }
  }, [presentationsData]);

  // ── close logic ───────────────────────────────────────────────────────────
  const doClose = () => {
    setConfirmClose(false);
    onClose();
  };

  const handleCloseRequest = () => {
    if (isDirty) setConfirmClose(true);
    else doClose();
  };

  const handleValuesChange = (updated: ProductPresentationFormValues) => {
    setValues(updated);
    setIsDirty(true);
  };

  const handleShortCodeConflict = (index: number, hasConflict: boolean) => {
    setShortCodeConflicts(prev => {
      const next = new Set(prev);
      if (hasConflict) next.add(index);
      else next.delete(index);
      return next;
    });
  };

  const handleIvaChange = (iva: Iva | null) => {
    setIvaSelected(iva);
    setIsDirty(true);
  };

  const handleProductSelectorChange = (product: Product) => {
    setSelectedProduct(product);
    setIsRecentlyCreated(false);
    setIsDirty(false);
  };

  const handleProductCreated = (product: Product) => {
    setSelectedProduct(product);
    setIsRecentlyCreated(true);
    setIsDirty(false);
  };

  // ── mutation ──────────────────────────────────────────────────────────────
  const mutation = useMutation({
    mutationFn: async () => {
      const productPayload = {
        product_name: values.product_name,
        brand_id: values.brand_id,
        category_id: values.category_id,
        sub_category_id: values.sub_category_id,
        iva_id: values.iva_id,
        barcode: values.barcode,
        product_description: values.product_description,
        observations: values.observations,
        tags: values.tags,
      };

      const presentationsPayload = values.presentations.map((p) => ({
        product_presentation_id: p.product_presentation_id ?? null,
        product_presentation_name: p.product_presentation_name,
        short_code: p.short_code,
        bulk_quantity_equivalence: p.bulk_quantity_equivalence,
        sell_type: p.sell_type,
        sell_unit: p.sell_unit,
        auto_stock_calc: p.auto_stock_calc,
      }));

      if (!selectedProduct?.product_id) throw new Error("No hay producto seleccionado");
      await rpcUpdateProductWithPresentations(
        selectedProduct.product_id as number,
        productPayload,
        presentationsPayload
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["product_presentations"] });
      if (selectedProduct?.product_id) {
        queryClient.invalidateQueries({
          queryKey: ["ppm-presentations", selectedProduct.product_id],
        });
      }
      invalidateStock();
      if (selectedProduct?.product_id) {
        onSuccess?.(selectedProduct.product_id as number);
      }
      toast("Producto actualizado", { icon: "✅" });
      doClose();
    },
    onError: (error: any) => {
      toast(error.message, { icon: "⚠️" });
    },
  });

  // ── render ────────────────────────────────────────────────────────────────
  const isLoading = mutation.isLoading;
  const isInitialLoading = isEditProp && selectedProduct == null;
  const isEditMode = selectedProduct?.product_id != null;

  return (
    <>
      <DialogHeader>
        <DialogTitle>Producto y envases</DialogTitle>
      </DialogHeader>

      {isInitialLoading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <>
          {/* ── Product selector ── */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">Producto</span>
              {isRecentlyCreated ? (
                <span className="inline-flex items-center gap-1 text-xs font-medium bg-purple-100 text-purple-700 px-2 py-0.5 rounded-full">
                  <PlusCircle className="w-3 h-3" /> Producto creado recientemente
                </span>
              ) : isEditMode ? (
                <span className="inline-flex items-center gap-1 text-xs font-medium bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">
                  <Pencil className="w-3 h-3" /> Editando existente
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs font-medium bg-green-100 text-green-700 px-2 py-0.5 rounded-full">
                  <PlusCircle className="w-3 h-3" /> Nuevo producto
                </span>
              )}
            </div>
            <ProductSelectorRoot
              value={selectedProduct ?? emptyProduct}
              onChange={handleProductSelectorChange}
              onCreated={handleProductCreated}
              disabled={isLoading}
            >
              <SelectProduct />
              <CreateProduct />
            </ProductSelectorRoot>
          </div>

          {/* ── Form body with overlay when no product is selected ── */}
          <div className="relative">
            <ProductPresentationFormBody
              values={values}
              onChange={handleValuesChange}
              onShortCodeConflict={handleShortCodeConflict}
              ivaSelected={ivaSelected}
              onIvaChange={handleIvaChange}
              disabled={isLoading || !selectedProduct}
            />
            {!selectedProduct && (
              <div className="absolute inset-0 backdrop-blur-[2px] bg-background/60 rounded-lg flex items-center justify-center">
                <p className="text-sm text-muted-foreground text-center px-6">
                  Seleccioná el producto a editar o creá uno nuevo
                </p>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" disabled={isLoading} onClick={handleCloseRequest}>
              Cancelar
            </Button>
            <Button
              disabled={isLoading}
              onClick={() => {
                if (shortCodeConflicts.size > 0) {
                  toast("Hay códigos cortos ya utilizados por otros envases. Corregílos antes de guardar.", { icon: "⚠️" });
                  return;
                }
                const errors = getValidationErrors(values);
                if (errors.length > 0) {
                  toast(errors.join("\n"), { icon: "⚠️" });
                  return;
                }
                mutation.mutate();
              }}
            >
              {isLoading ? "Guardando..." : "Guardar cambios"}
            </Button>
          </DialogFooter>
        </>
      )}

      <ConfirmCloseDialog
        open={confirmClose}
        title="¿Cerrar sin guardar?"
        description="Los cambios en el producto y sus envases no se guardarán."
        onConfirm={doClose}
        onCancel={() => setConfirmClose(false)}
      />
    </>
  );
}

// ─── Outer trigger (manages open state only) ────────────────────────────────

interface ProductPresentationManagerTriggerProps {
  productPresentationId?: number | null;
  productId?: number | null;
  isShortCut?: boolean;
  disabled?: boolean;
  onSuccess?: (productId: number) => void;
  externalOpen?: boolean;
  onExternalOpenChange?: (open: boolean) => void;
  isEditProp?: boolean;
}

export function ProductPresentationManagerTrigger({
  productPresentationId = null,
  productId = null,
  isShortCut = false,
  disabled = false,
  onSuccess,
  externalOpen,
  onExternalOpenChange,
  isEditProp
}: ProductPresentationManagerTriggerProps) {

  const isControlled = externalOpen !== undefined;

  const [internalOpen, setInternalOpen] = useState(false);
  const open = isControlled ? externalOpen! : internalOpen;
  const setOpen = (next: boolean) => {
    if (isControlled) onExternalOpenChange?.(next);
    else setInternalOpen(next);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) setOpen(true);
        else setOpen(false);
      }}
    >
      {!isControlled && (
        <DialogTrigger asChild>
          {isShortCut ? (
            <SidebarMenuButton>Producto/Envase</SidebarMenuButton>
          ) : isEditProp ? (
            <Button size="icon" variant="outline" disabled={disabled} className="border border-gray-200 shrink-0">
              <Pencil className="w-4 h-4" />
            </Button>
          ) : (
            <Button size="icon" variant="outline" disabled={disabled} className="border border-gray-200">
              <PlusCircle className="w-5 h-5" />
            </Button>
          )}
        </DialogTrigger>
      )}

      <DialogContent
        className="sm:max-w-[1200px] max-h-[90vh] overflow-y-auto"
        onInteractOutside={(e) => { e.preventDefault(); setOpen(false); }}
        onEscapeKeyDown={(e) => { e.preventDefault(); setOpen(false); }}
      >
        {open && (
          <ProductPresentationManagerForm
            productPresentationId={productPresentationId}
            productId={productId}
            isEditProp={isEditProp}
            onClose={() => setOpen(false)}
            onSuccess={onSuccess}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
