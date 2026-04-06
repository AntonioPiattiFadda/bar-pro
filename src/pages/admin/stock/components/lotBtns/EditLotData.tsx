import ManageProductPrices from "@/components/admin/pricesManagement.tsx/ManageProductPricesTabs";
import { formatDate } from "@/utils";
import { MoneyInput } from "@/components/admin/ui/MoneyInput";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { ConfirmCloseDialog } from "@/components/ui/confirm-close-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getLastLotForPresentation, getLastLotForProduct, getLotById, getLotExtraCosts, updateLotCosts } from "@/service/lots";
import type { Lot } from "@/types/lots";
import type { LotExtraCost } from "@/types/lotExtraCosts";
import type { ProductPresentation } from "@/types/productPresentation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useInvalidateStockQueries } from "@/hooks/useInvalidateStockQueries";
import { Info, Pencil, Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { calcFromBulk, calcFromTotal, calcFromUnit, ZERO_GROUP, type CostGroup } from "./costCalculations";

type LocalExtraCost = LotExtraCost & {
  per_bulk: number;
  total: number;
};

export function EditLotData({
  productName,
  productId,
  productPresentation,
  lotId,
}: {
  productName: string;
  productId: number;
  productPresentation: Pick<
    ProductPresentation,
    | "product_presentation_id"
    | "product_presentation_name"
    | "bulk_quantity_equivalence"
    | "sell_unit"
    | "auto_stock_calc"
  >;
  lotId?: number;
}) {
  const queryClient = useQueryClient();
  const invalidateStock = useInvalidateStockQueries();
  const [isOpen, setIsOpen] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [formData, setFormData] = useState<Lot | null>(null);
  const [purchaseCost, setPurchaseCost] = useState<CostGroup>(ZERO_GROUP);
  const [extraCosts, setExtraCosts] = useState<LocalExtraCost[]>([]);

  const showBulk = (productPresentation.bulk_quantity_equivalence ?? 0) !== 1;
  const round2 = (n: number) => Math.round(n * 100) / 100;

  const queryKey = lotId
    ? ["lot", lotId]
    : ["last-lot", productPresentation.auto_stock_calc ? `product-${productId}` : `presentation-${productPresentation.product_presentation_id}`];

  const { data: lot, isLoading: isLoadingLot } = useQuery({
    queryKey,
    queryFn: () => lotId
      ? getLotById(lotId)
      : productPresentation.auto_stock_calc
        ? getLastLotForProduct(productId)
        : getLastLotForPresentation(productPresentation.product_presentation_id!),
    enabled: isOpen,
  });

  const { data: dbExtraCosts } = useQuery({
    queryKey: ["lot-extra-costs", lot?.lot_id],
    queryFn: () => getLotExtraCosts(lot!.lot_id),
    enabled: isOpen && !!lot?.lot_id,
  });

  // Derived final cost (rendered, not stored in formData)
  const stockQty = formData?.initial_stock_quantity ?? 0;
  const equiv = productPresentation.bulk_quantity_equivalence ?? 1;
  const allCosts = [purchaseCost, ...extraCosts.map(e => ({ per_unit: e.cost_per_unit, per_bulk: e.per_bulk, total: e.total }))];
  const finalCostPerUnit = round2(allCosts.reduce((s, c) => s + c.per_unit, 0));
  const finalCostPerBulk = round2(allCosts.reduce((s, c) => s + c.per_bulk, 0));
  const finalCostTotal = round2(allCosts.reduce((s, c) => s + c.total, 0));

  useEffect(() => {
    if (!isOpen || !lot) return;
    const stock = lot.initial_stock_quantity ?? 0;
    const purchase = lot.purchase_cost_per_unit
      ? calcFromUnit(lot.purchase_cost_per_unit, stock, equiv)
      : ZERO_GROUP;
    setPurchaseCost(purchase);
    setFormData(lot);
  }, [lot, isOpen]);

  useEffect(() => {
    if (!dbExtraCosts) return;
    setExtraCosts(dbExtraCosts.map(ec => {
      const cost = ec.cost_per_unit
        ? calcFromUnit(ec.cost_per_unit, lot?.initial_stock_quantity ?? 0, equiv)
        : ZERO_GROUP;
      return { ...ec, per_bulk: cost.per_bulk, total: cost.total };
    }));
  }, [dbExtraCosts]);

  const doClose = () => {
    setFormData(null);
    setPurchaseCost(ZERO_GROUP);
    setExtraCosts([]);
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

  const mutation = useMutation({
    mutationFn: async (data: { lot: Partial<Lot>; extraCosts: Pick<LotExtraCost, "extra_cost_preset_id" | "extra_cost_name" | "cost_per_unit">[] }) =>
      updateLotCosts(lot!.lot_id, data.lot, data.extraCosts),
    onSuccess: () => {
      invalidateStock();
      queryClient.invalidateQueries({ queryKey });
      toast.success("Costos del lote actualizados");
      doClose();
    },
    onError: (error) => {
      const msg =
        typeof error === "object" && error !== null && "message" in error
          ? String((error as { message?: unknown }).message)
          : "Error desconocido";
      toast.error("Error al actualizar: " + msg);
    },
  });

  const handlePurchaseChange = (field: 'per_bulk' | 'per_unit' | 'total', value: number) => {
    setIsDirty(true);
    const cost =
      field === 'per_bulk' ? calcFromBulk(value, stockQty, equiv) :
      field === 'per_unit' ? calcFromUnit(value, stockQty, equiv) :
      calcFromTotal(value, stockQty, equiv);
    setPurchaseCost(cost);
  };

  const handleAddExtraCost = () => {
    setIsDirty(true);
    setExtraCosts(prev => [...prev, {
      lot_extra_cost_id: 0,
      lot_id: formData?.lot_id ?? 0,
      extra_cost_preset_id: null,
      extra_cost_name: '',
      cost_per_unit: 0,
      per_bulk: 0,
      total: 0,
    }]);
  };

  const handleRemoveExtraCost = (index: number) => {
    setIsDirty(true);
    setExtraCosts(prev => prev.filter((_, i) => i !== index));
  };

  const handleUpdateExtraCost = (index: number, field: 'per_bulk' | 'per_unit' | 'total', value: number) => {
    setIsDirty(true);
    const cost =
      field === 'per_bulk' ? calcFromBulk(value, stockQty, equiv) :
      field === 'per_unit' ? calcFromUnit(value, stockQty, equiv) :
      calcFromTotal(value, stockQty, equiv);
    setExtraCosts(prev => prev.map((ec, i) =>
      i === index ? { ...ec, cost_per_unit: cost.per_unit, per_bulk: cost.per_bulk, total: cost.total } : ec
    ));
  };

  const handleExtraCostNameChange = (index: number, name: string) => {
    setIsDirty(true);
    setExtraCosts(prev => prev.map((ec, i) => i === index ? { ...ec, extra_cost_name: name } : ec));
  };

  const handleSubmit = () => {
    if (!formData) return;
    const unnamedCost = extraCosts.find(ec => !ec.extra_cost_name.trim());
    if (unnamedCost) {
      toast.error('Todos los costos extra deben tener un nombre');
      return;
    }
    const dbExtraCosts = extraCosts.map(({ extra_cost_preset_id, extra_cost_name, cost_per_unit }) => ({
      extra_cost_preset_id,
      extra_cost_name,
      cost_per_unit,
    }));
    mutation.mutate({
      lot: {
        purchase_cost_per_unit: purchaseCost.per_unit,
        final_cost_per_unit: finalCostPerUnit,
      },
      extraCosts: dbExtraCosts,
    });
  };

  return (
    <>
      <Dialog open={isOpen} onOpenChange={(next) => { if (next) setIsOpen(true); else handleCloseRequest(); }}>
        <DialogTrigger asChild>
          <Button variant="outline" size="icon">
            <Pencil className="h-4 w-4" />
          </Button>
        </DialogTrigger>
        <DialogContent
          className="border-4 border-blue-500 flex flex-col gap-2 w-[90vw] max-w-[1400px] max-h-[90vh] min-h-[500px] overflow-hidden"
          onInteractOutside={(e) => { e.preventDefault(); handleCloseRequest(); }}
          onEscapeKeyDown={(e) => { e.preventDefault(); handleCloseRequest(); }}
        >
          <DialogHeader>
            <DialogTitle className="text-2xl">Editar — {productName} · {productPresentation.product_presentation_name}</DialogTitle>
          </DialogHeader>

          {/* Info de solo lectura */}
          <div className="grid grid-cols-3 gap-4 rounded-lg border bg-muted/40 px-4 py-3">
            <div className="flex flex-col gap-1">
              <Label className="text-xs text-muted-foreground">Producto</Label>
              <p className="text-sm font-medium">{productName}</p>
            </div>
            <div className="flex flex-col gap-1">
              <Label className="text-xs text-muted-foreground">Envase</Label>
              <p className="text-sm font-medium">
                {productPresentation.product_presentation_name ?? "--"}
                {productPresentation.bulk_quantity_equivalence
                  ? ` (${productPresentation.bulk_quantity_equivalence} u/kg)`
                  : ""}
              </p>
            </div>
            <div className="flex flex-col gap-1">
              <Label className="text-xs text-muted-foreground">Stock inicial (último lote)</Label>
              <Input
                disabled
                value={lot?.initial_stock_quantity ?? "--"}
                className="h-8 bg-background"
              />
            </div>
          </div>

          {isLoadingLot || (lot && !formData) ? (
            <div className="flex-1 flex items-center justify-center text-muted-foreground text-sm">
              Cargando lote...
            </div>
          ) : (
            <div className="flex flex-row gap-4 flex-1 overflow-hidden min-h-0">

              {/* LEFT: costos */}
              <div className={`flex flex-col gap-2 flex-1 min-w-0 overflow-y-auto pr-1 relative ${!lot ? "opacity-40 pointer-events-none select-none" : ""}`}>

                <p className="text-xl font-semibold text-blue-600 text-center">
                  Costos del último lote registrado
                  {lot?.created_at && (
                    <span className="ml-2 text-base font-normal text-muted-foreground">
                      — {formatDate(lot.created_at)}
                    </span>
                  )}
                </p>

                {!lot && (
                  <div className="absolute inset-0 z-10 flex items-center justify-center">
                    <span className="bg-background/80 text-muted-foreground text-sm px-3 py-1.5 rounded-md border">
                      Sin lote registrado
                    </span>
                  </div>
                )}

                <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground text-center">
                  <Info className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    El stock inicial es de solo lectura. Los costos se recalculan{" "}
                    <strong>automáticamente</strong> desde el costo ingresado.
                  </span>
                </div>

                <Card className="border-none p-2 shadow-none bg-transparent">
                  {/* Header */}
                  <div className={`grid ${showBulk ? "grid-cols-[120px_1fr_1fr_1fr]" : "grid-cols-[120px_1fr_1fr]"} gap-3 w-full mb-1 px-1`}>
                    <div />
                    {showBulk && <p className="text-xs font-medium text-muted-foreground text-center">Por bulto</p>}
                    <p className="text-xs font-medium text-muted-foreground text-center">Por unidad / Kg</p>
                    <p className="text-xs font-medium text-muted-foreground text-center">Total</p>
                  </div>

                  {/* Compra */}
                  <div className={`grid ${showBulk ? "grid-cols-[120px_1fr_1fr_1fr]" : "grid-cols-[120px_1fr_1fr]"} gap-3 w-full items-end`}>
                    <p className="text-sm font-medium pb-2 text-right pr-2">Compra</p>
                    {showBulk && <MoneyInput value={purchaseCost.per_bulk || undefined} onChange={(v) => handlePurchaseChange('per_bulk', v ?? 0)} />}
                    <MoneyInput value={purchaseCost.per_unit || undefined} onChange={(v) => handlePurchaseChange('per_unit', v ?? 0)} />
                    <MoneyInput value={purchaseCost.total || undefined} onChange={(v) => handlePurchaseChange('total', v ?? 0)} />
                  </div>

                  {/* Costos extra */}
                  <div className="flex items-center gap-2 mt-3 mb-1">
                    <div className="flex-1 h-px bg-border" />
                    <span className="text-xs text-muted-foreground">Costos extra</span>
                    <Button type="button" size="icon" variant="ghost" className="h-6 w-6" onClick={handleAddExtraCost}>
                      <Plus className="h-3.5 w-3.5" />
                    </Button>
                    <div className="flex-1 h-px bg-border" />
                  </div>

                  {extraCosts.map((ec, index) => (
                    <div key={index} className={`grid ${showBulk ? "grid-cols-[120px_1fr_1fr_1fr_auto]" : "grid-cols-[120px_1fr_1fr_auto]"} gap-3 w-full items-end mt-2`}>
                      <Input
                        placeholder="Ej: Flete"
                        value={ec.extra_cost_name}
                        onChange={(e) => handleExtraCostNameChange(index, e.target.value)}
                        className="h-9 text-sm"
                      />
                      {showBulk && <MoneyInput value={ec.per_bulk || undefined} onChange={(v) => handleUpdateExtraCost(index, 'per_bulk', v ?? 0)} />}
                      <MoneyInput value={ec.cost_per_unit || undefined} onChange={(v) => handleUpdateExtraCost(index, 'per_unit', v ?? 0)} />
                      <MoneyInput value={ec.total || undefined} onChange={(v) => handleUpdateExtraCost(index, 'total', v ?? 0)} />
                      <Button type="button" size="icon" variant="ghost" className="h-9 w-9 text-muted-foreground hover:text-destructive" onClick={() => handleRemoveExtraCost(index)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}

                  {/* Final (read-only) */}
                  <div className={`grid ${showBulk ? "grid-cols-[120px_1fr_1fr_1fr]" : "grid-cols-[120px_1fr_1fr]"} gap-3 w-full items-end mt-3 pt-2 border-t`}>
                    <p className="text-sm font-semibold pb-2 text-right pr-2">Total final</p>
                    {showBulk && <MoneyInput disabled value={finalCostPerBulk || undefined} onChange={() => {}} />}
                    <MoneyInput disabled value={finalCostPerUnit || undefined} onChange={() => {}} />
                    <MoneyInput disabled value={finalCostTotal || undefined} onChange={() => {}} />
                  </div>
                </Card>
              </div>

              {/* RIGHT: precios */}
              <div className="w-[520px] shrink-0 border-l pl-4 overflow-y-auto flex flex-col gap-2">
                <p className="text-sm font-medium">Precios</p>
                <ManageProductPrices
                  mode="inline"
                  productPresentationId={productPresentation.product_presentation_id}
                  finalCost={{
                    final_cost_total: finalCostTotal || null,
                    final_cost_per_unit: finalCostPerUnit || null,
                    final_cost_per_bulk: finalCostPerBulk || null,
                  }}
                  bulkQuantityEquivalence={productPresentation.bulk_quantity_equivalence ?? null}
                  sellUnit={productPresentation.sell_unit ?? null}
                  presentationName={productPresentation.product_presentation_name ?? null}
                />
              </div>
            </div>
          )}

          <DialogFooter className="mt-auto translate-y-6 sticky bottom-0 right-0 bg-white border-t border-t-gray-200 py-4">
            <Button variant="outline" disabled={mutation.isLoading} onClick={handleCloseRequest}>
              Cancelar
            </Button>
            {lot && (
              <Button onClick={handleSubmit} disabled={mutation.isLoading}>
                {mutation.isLoading ? "Guardando..." : "Guardar cambios"}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmCloseDialog
        open={confirmClose}
        title="¿Cerrar sin guardar?"
        description="Los cambios en los costos del lote no se guardarán."
        onConfirm={doClose}
        onCancel={() => setConfirmClose(false)}
      />
    </>
  );
}
