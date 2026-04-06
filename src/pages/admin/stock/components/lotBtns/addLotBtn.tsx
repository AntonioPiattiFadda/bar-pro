import React from "react";
import { adaptProductForDb } from "@/adapters/products";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { LotContainersStock } from "@/types/lotContainersStock";
import type { Lot } from "@/types/lots";
import type { ProductPresentation } from "@/types/productPresentation";
import type { Product } from "@/types/products";
import type { Stock } from "@/types/stocks";
import { DialogClose } from "@radix-ui/react-dialog";
import { Info, Plus, PlusCircle, Trash2 } from "lucide-react";
import { InfoTooltip } from "@/components/ui/InfoTooltip";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { emptyLot } from "../../../../../components/admin/emptyFormData";
import { ProductPresentationComboSelector } from "../../../../../components/admin/selectors/productPresentationComboSelector";
import { ProductPresentationManagerTrigger } from "../../../../../components/admin/productPresentationAndProductDialog/ProductPresentationManager";
import { getProduct } from "@/service/products";
import { getProductPresentations } from "@/service/productPresentations";
import { MoneyInput } from "../../../../../components/admin/ui/MoneyInput";
import ManageProductPrices from "../../../../../components/admin/pricesManagement.tsx/ManageProductPricesTabs";
import StockAssignationContainer from "./StockAssignationContainer";
import { calcFromBulk, calcFromUnit, calcFromTotal, ZERO_GROUP, type CostGroup } from "./costCalculations";
import type { LotExtraCost } from "@/types/lotExtraCosts";

// LotExtraCost extended with UI-only derived display fields
type LocalExtraCost = LotExtraCost & {
  per_bulk: number;
  total: number;
};


export function AddLotBtn({
  onAddElement,
  loading = false,
  initialProduct,
  initialProductPresentation,
  trigger,
}: {
  onAddElement: (lot: Lot, stock: Stock[], lotContainersStock: LotContainersStock[], extraCosts: Pick<LotExtraCost, "extra_cost_preset_id" | "extra_cost_name" | "cost_per_unit">[]) => void;
  loading?: boolean;
  initialProduct?: Product;
  initialProductPresentation?: Partial<ProductPresentation>;
  trigger?: React.ReactNode;
}) {



  // checkHasOverSell
  // const [creationMode, setCreationMode] = useState<CreationMode>("SHORT");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [managerOpen, setManagerOpen] = useState(false);

  const [formData, setFormData] = useState<Lot>(emptyLot);

  const [stock, setStock] = useState<Stock[]>([]);

  const [lotContainersStock, setLotContainersStock] = useState<LotContainersStock[]>([]);

  const [selectedProduct, setSelectedProduct] = useState<Product>(initialProduct ?? ({} as Product));

  const [selectedProductPresentation, setSelectedProductPresentation] = useState<Partial<ProductPresentation> | null>(initialProductPresentation ?? null);

  const [tab, setTab] = useState("lot");

  // const isProductSelected = Boolean(selectedProduct.product_id);
  const isProductSelected = true;

  const [isEditing, setIsEditing] = useState(false);
  const [pendingConfirm, setPendingConfirm] = useState(false);

  const [purchaseCost, setPurchaseCost] = useState<CostGroup>(ZERO_GROUP);
  const [extraCosts, setExtraCosts] = useState<LocalExtraCost[]>([]);

  const showBulk = (selectedProductPresentation?.bulk_quantity_equivalence ?? 0) !== 1;

  const round2 = (n: number) => Math.round(n * 100) / 100;

  // Derived final cost (rendered, not stored in formData)
  const allCosts = [purchaseCost, ...extraCosts.map(e => ({ per_unit: e.cost_per_unit, per_bulk: e.per_bulk, total: e.total }))];
  const finalCostPerUnit = round2(allCosts.reduce((s, c) => s + c.per_unit, 0));
  const finalCostPerBulk = round2(allCosts.reduce((s, c) => s + c.per_bulk, 0));
  const finalCostTotal = round2(allCosts.reduce((s, c) => s + c.total, 0));

  // Sync state from props when modal is closed — handles React reusing this
  // component instance across different rows (TanStack Table reconciliation).
  useEffect(() => {
    if (!isModalOpen && initialProduct) {
      setSelectedProduct(initialProduct);
    }
  }, [initialProduct?.product_id, isModalOpen]);

  useEffect(() => {
    if (!isModalOpen) {
      setSelectedProductPresentation(initialProductPresentation ?? null);
    }
  }, [initialProductPresentation?.product_presentation_id, isModalOpen]);

  useEffect(() => {
    if (!loading) {
      handleClose();
    }
  }, [loading]);

  useEffect(() => {
    if (!pendingConfirm) return;
    const totalAssigned = stock.reduce((acc, s) => acc + (s.quantity || 0), 0);
    const totalStock = formData.initial_stock_quantity || 0;
    if (totalAssigned >= totalStock && totalStock > 0) {
      setPendingConfirm(false);
    }
  }, [stock, pendingConfirm, formData.initial_stock_quantity]);


  const doSubmit = () => {
    const equiv = selectedProductPresentation?.bulk_quantity_equivalence || 1;

    const adaptedStock = stock.map(s => ({
      ...s,
      product_id: selectedProduct.product_id!,
      lot_id: formData.lot_id!,
      quantity: (s.quantity || 0) * equiv,
    }));

    const unnamedCost = extraCosts.find(ec => !ec.extra_cost_name.trim());
    if (unnamedCost) {
      toast('Todos los costos extra deben tener un nombre');
      return;
    }

    const dbExtraCosts = extraCosts.map(({ extra_cost_preset_id, extra_cost_name, cost_per_unit }) => ({
      extra_cost_preset_id,
      extra_cost_name,
      cost_per_unit,
    }));

    const lotPayload = {
      ...formData,
      product_name: selectedProduct.product_name,
      product_id: selectedProduct.product_id,
      product_presentation_id: selectedProductPresentation?.product_presentation_id ?? null,
      auto_stock_calc: selectedProductPresentation?.auto_stock_calc ?? false,
      initial_stock_quantity: (formData.initial_stock_quantity || 0) * equiv,
      purchase_cost_per_unit: purchaseCost.per_unit,
      final_cost_per_unit: finalCostPerUnit,
    };

    console.log('[AddLotBtn] doSubmit — lotPayload:', lotPayload);
    console.log('[AddLotBtn] doSubmit — product_presentation_id:', lotPayload.product_presentation_id, '| auto_stock_calc:', lotPayload.auto_stock_calc);
    console.log('[AddLotBtn] doSubmit — adaptedStock:', adaptedStock);
    console.log('[AddLotBtn] doSubmit — dbExtraCosts:', dbExtraCosts);

    onAddElement(lotPayload as Lot, adaptedStock as Stock[], [] as LotContainersStock[], dbExtraCosts);

    if (!loading) {
      handleClose();
    }
  };

  const handleSubmit = async () => {
    if (!isProductSelected) {
      toast('Debes seleccionar un producto para agregar al remito');
      return
    };

    if (!selectedProduct.product_id) {
      toast('Debes seleccionar un producto para agregar');
      return
    }

    if (!selectedProductPresentation?.product_presentation_id) {
      toast('Debes seleccionar una presentacion para agregar');
      return
    }

    if (!formData.initial_stock_quantity || formData.initial_stock_quantity <= 0) {
      toast('Debes ingresar la cantidad de stock nuevo');
      return;
    }

    const totalStock = formData.initial_stock_quantity || 0;
    const totalAssigned = stock.reduce((acc, s) => acc + (s.quantity || 0), 0);
    if (totalAssigned < totalStock) {
      setPendingConfirm(true);
      return;
    }

    doSubmit();
  };

  const handleClose = () => {
    setIsModalOpen(false);
    setIsEditing(false);
    setSelectedProduct(initialProduct ?? adaptProductForDb({} as Product));
    setFormData(emptyLot);
    setSelectedProductPresentation(initialProductPresentation ?? null);
    setStock([]);
    setLotContainersStock([]);
    setPendingConfirm(false);
    setPurchaseCost(ZERO_GROUP);
    setExtraCosts([]);
  };

  const handleStockChange = (value: number) => {
    const equiv = selectedProductPresentation?.bulk_quantity_equivalence ?? 1;
    setLotContainersStock(prev => prev.map(lcs => ({ ...lcs, quantity: 0 })));
    setPurchaseCost(value === 0 ? ZERO_GROUP : calcFromUnit(purchaseCost.per_unit, value, equiv));
    setExtraCosts(prev => prev.map(ec => {
      const cost = value === 0 ? ZERO_GROUP : calcFromUnit(ec.cost_per_unit, value, equiv);
      return { ...ec, cost_per_unit: cost.per_unit, per_bulk: cost.per_bulk, total: cost.total };
    }));
    setFormData(prev => ({ ...prev, initial_stock_quantity: value }));
  };

  const handlePurchaseChange = (field: 'per_bulk' | 'per_unit' | 'total', value: number) => {
    const stockQty = formData.initial_stock_quantity ?? 0;
    const equiv = selectedProductPresentation?.bulk_quantity_equivalence ?? 1;
    const cost =
      field === 'per_bulk' ? calcFromBulk(value, stockQty, equiv) :
        field === 'per_unit' ? calcFromUnit(value, stockQty, equiv) :
          calcFromTotal(value, stockQty, equiv);
    setPurchaseCost(cost);
  };

  const handleAddExtraCost = () => {
    setExtraCosts(prev => [...prev, {
      lot_extra_cost_id: 0,
      lot_id: formData.lot_id,
      extra_cost_preset_id: null,
      extra_cost_name: '',
      cost_per_unit: 0,
      per_bulk: 0,
      total: 0,
    }]);
  };

  const handleRemoveExtraCost = (index: number) => {
    setExtraCosts(prev => prev.filter((_, i) => i !== index));
  };

  const handleUpdateExtraCost = (index: number, field: 'per_bulk' | 'per_unit' | 'total', value: number) => {
    const stockQty = formData.initial_stock_quantity ?? 0;
    const equiv = selectedProductPresentation?.bulk_quantity_equivalence ?? 1;
    const cost =
      field === 'per_bulk' ? calcFromBulk(value, stockQty, equiv) :
        field === 'per_unit' ? calcFromUnit(value, stockQty, equiv) :
          calcFromTotal(value, stockQty, equiv);
    setExtraCosts(prev => prev.map((ec, i) =>
      i === index ? { ...ec, cost_per_unit: cost.per_unit, per_bulk: cost.per_bulk, total: cost.total } : ec
    ));
  };

  const handleExtraCostNameChange = (index: number, name: string) => {
    setExtraCosts(prev => prev.map((ec, i) => i === index ? { ...ec, extra_cost_name: name } : ec));
  };

  return (
    <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
      <div className="flex items-center gap-1">
        <DialogTrigger asChild>
          {trigger ?? (
            <Button className="bg-primary text-accent" variant="outline">
              <Plus className="mr-2 h-4 w-4" />
              Agregar stock
            </Button>
          )}
        </DialogTrigger>
        {!trigger && <InfoTooltip message="Agregar nuevo stock de un producto" />}
      </div>
      <DialogContent
        className="border-4 border-green-300 flex flex-col gap-2 w-[90vw] max-w-[1400px] max-h-[90vh] min-h-[500px] overflow-hidden"
      >
        <DialogHeader>
          <DialogTitle className="flex flex-row gap-2 items-center text-2xl">
            {isEditing
              ? "Editando producto"
              : `${selectedProduct.product_name
                ? "Agregar stock a Producto: " + selectedProduct.product_name
                : "Agregar stock"
              }`}
            {selectedProduct?.public_image_src && (
              <div>
                <img className="w-6 h-6" src={selectedProduct?.public_image_src || ""} />
              </div>
            )}
          </DialogTitle>
          {/* <DialogDescription>
            Completá la información del nuevo elemento que querés publicar.
            </DialogDescription> */}
        </DialogHeader>

        {!isEditing && (
          <div className="flex flex-col gap-1">
            <Label className="text-sm font-medium">Producto y envase</Label>
            <div className="flex items-center gap-2">
              <div className="flex-1">
                <ProductPresentationComboSelector
                  onSelect={({ product, presentation }) => {
                    setSelectedProduct(product);
                    setSelectedProductPresentation(presentation);
                    setStock([]);
                  }}
                  selectedLabel={selectedProductPresentation?.product_presentation_name}
                  selectedProductName={selectedProduct?.product_name}
                  onCreateNew={() => setManagerOpen(true)}
                />
              </div>

              {selectedProductPresentation?.product_presentation_id && (
                <ProductPresentationManagerTrigger
                  productId={selectedProduct?.product_id ?? null}
                  isEditProp={true}
                  onSuccess={(productId) => {
                    const ppId = selectedProductPresentation?.product_presentation_id;
                    if (!ppId) return;
                    Promise.all([
                      getProduct(productId),
                      getProductPresentations(productId),
                    ]).then(([{ product }, presArr]) => {
                      setSelectedProduct(product);
                      const fresh = (presArr ?? []).find(p => p.product_presentation_id === ppId);
                      if (fresh) setSelectedProductPresentation(fresh as unknown as Partial<ProductPresentation>);
                    }).catch(console.error);
                  }}
                />
              )}


              <Button
                size="icon"
                variant="outline"
                className="border border-gray-200 shrink-0"
                onClick={() => setManagerOpen(true)}
              >
                <PlusCircle className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}

        <ProductPresentationManagerTrigger
          externalOpen={managerOpen}
          onExternalOpenChange={setManagerOpen}
          onSuccess={(productId) => {
            Promise.all([
              getProduct(productId),
              getProductPresentations(productId),
            ]).then(([{ product }, presArr]) => {
              setSelectedProduct(product);
              const first = (presArr ?? [])[0];
              if (first) setSelectedProductPresentation(first as unknown as Partial<ProductPresentation>);
            }).catch(console.error);
          }}
        />


        {isProductSelected ? (
          <>

            {/* Stock nuevo — prominent, full width */}
            <div className="rounded-lg border-2 border-blue-200 bg-blue-50 px-4 py-3 flex flex-col gap-1">
              <Label htmlFor="initial_stock_quantity" className="text-sm font-semibold text-blue-700">
                {selectedProductPresentation?.product_presentation_name
                  ? `Stock nuevo (en ${selectedProductPresentation.product_presentation_name})`
                  : "Stock nuevo"}
              </Label>
              <Input
                id="initial_stock_quantity"
                type="number"
                placeholder="--"
                className="text-lg h-11 font-medium bg-white"
                value={formData.initial_stock_quantity || undefined}
                onChange={(e) => handleStockChange(Number(e.target.value))}
              />
              {selectedProductPresentation?.bulk_quantity_equivalence && formData.initial_stock_quantity ? (
                <p className="text-xs text-blue-600">
                  = {(formData.initial_stock_quantity || 0) * selectedProductPresentation.bulk_quantity_equivalence} kg/un en unidad base
                </p>
              ) : null}
            </div>

            <div className="flex flex-row gap-4 flex-1 overflow-hidden min-h-0 relative">

              {/* Overlay: shown when product / presentation / stock not set */}
              {(() => {
                const msg = !selectedProduct.product_id
                  ? "Seleccioná un producto para continuar"
                  : !selectedProductPresentation?.product_presentation_id
                    ? "Seleccioná un envase para modificar costos y precios"
                    : !formData.initial_stock_quantity
                      ? "Ingresá la cantidad de stock nuevo para continuar"
                      : null;
                return msg ? (
                  <div className="absolute inset-0 z-20 bg-background/75 backdrop-blur-[2px] flex items-center justify-center rounded-lg pointer-events-none">
                    <p className="text-muted-foreground text-sm font-medium px-4 text-center">{msg}</p>
                  </div>
                ) : null;
              })()}

              {/* LEFT: form */}
              <div className="flex flex-col gap-2 flex-1 min-w-0 overflow-y-auto pr-1">





                <Tabs value={tab} onValueChange={setTab} className="w-full">
                  <TabsList className=" w-full">
                    <TabsTrigger value="lot">Costos</TabsTrigger>
                    {/* <TabsTrigger value="prices">Precios</TabsTrigger> */}
                    <TabsTrigger value="stock">Asignación</TabsTrigger>

                  </TabsList>


                  <TabsContent value="lot" className="flex flex-col gap-2 mt-2">

                    <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground text-center">
                      <Info className="h-3.5 w-3.5 shrink-0" />
                      <span>
                        Para recalcular los costos <strong>automáticamente</strong> se requiere <strong>producto</strong>,{" "}
                        <strong>envase</strong> y <strong>stock inicial</strong>.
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

                      {/* Final (calculado) */}
                      <div className={`grid ${showBulk ? "grid-cols-[120px_1fr_1fr_1fr]" : "grid-cols-[120px_1fr_1fr]"} gap-3 w-full items-end mt-3 pt-2 border-t`}>
                        <p className="text-sm font-semibold pb-2 text-right pr-2">Total final</p>
                        {showBulk && <MoneyInput disabled value={finalCostPerBulk || undefined} onChange={() => { }} />}
                        <MoneyInput disabled value={finalCostPerUnit || undefined} onChange={() => { }} />
                        <MoneyInput disabled value={finalCostTotal || undefined} onChange={() => { }} />
                      </div>


                      <div className="grid grid-cols-2 gap-4 w-full">

                        <div className="flex flex-col gap-2">
                          <div className="flex gap-2">
                            <Label htmlFor="expiration_date">
                              Fecha de vencimiento. | Activar notificacion
                            </Label>
                            <input
                              type="checkbox"
                              checked={formData.expiration_date_notification}
                              onChange={(e) =>
                                setFormData({
                                  ...formData,
                                  expiration_date_notification: e.target.checked,
                                })
                              }
                            />
                          </div>
                          <Input
                            placeholder="Fecha de vencimiento"
                            // disabled={!isEditing}
                            type="date"
                            value={formData.expiration_date ?? ""}
                            onChange={(e) =>
                              setFormData({
                                ...formData,
                                expiration_date: e.target.value,
                              })
                            }
                          />
                        </div>

                        {/* <div className="flex flex-col gap-2">
                    <Label htmlFor="delivery_price">Costo de entrega</Label>
                    <Input
                    placeholder="Costo de entrega"
                    // disabled={!isEditing}
                    type="number"
                    value={formData.delivery_price || undefined}
                    onChange={(e) => handleUpdateLotField("delivery_price", Number(e.target.value))}
                    />
                    </div> */}

                      </div>








                      <div className="grid grid-cols-2 gap-4 w-full">




                        {/* <div className="flex flex-col gap-2 relative col-span-2">
                    <Label className="mt-2 absolute -top-4">
                    Cantidad por mayor / menor
                    </Label>
                    <div className="grid grid-cols-4 gap-4 mt-3">
                    <div>
                    <Label className="text-xs" htmlFor="company">
                    Cantidad por mayor
                    </Label>
                    <Input
                    id="company"
                    type="string"
                    value={
                      formData.sale_units_equivalence.mayor.quantity_in_base
                      }
                      onChange={(e) =>
                      setFormData({
                        ...formData,
                        sale_units_equivalence: {
                          ...formData.sale_units_equivalence,
                          mayor: {
                            ...formData.sale_units_equivalence.mayor,
                            quantity_in_base: Number(e.target.value) as unknown as 0,
                            },
                            },
                            })
                            }
                            />
                            </div>
                            <div>
                            <Label className="text-xs" htmlFor="company">
                            Cantidad por menor
                            </Label>
                            <Input
                            id="company"
                            type="string"
                            value={
                              formData.sale_units_equivalence.minor.quantity_in_base
                              }
                              onChange={(e) =>
                              setFormData({
                                ...formData,
                                sale_units_equivalence: {
                                  ...formData.sale_units_equivalence,
                                  minor: {
                                    ...formData.sale_units_equivalence.minor,
                                    quantity_in_base: Number(e.target.value) as unknown as 0,
                                    },
                                    },
                                    })
                                    }
                                    />
                                    </div>
                                    </div>
                                    </div> */}
                      </div>
                    </Card>
                  </TabsContent>



                  <TabsContent value="stock" className="flex flex-col gap-2 mt-2">
                    <StockAssignationContainer
                      disabled={false}
                      initial_stock_quantity={formData.initial_stock_quantity || 0}
                      stock={stock}
                      onChangeStock={(nextStock) => {
                        setStock(nextStock)
                      }}
                      lotContainersStock={lotContainersStock}
                      onChangeLotContainersStock={(newLotContainers: LotContainersStock[]) => {
                        setLotContainersStock(newLotContainers);
                      }}
                      pId={selectedProduct.product_id || 0}
                      ppId={selectedProductPresentation?.product_presentation_id || 0}
                      unitLabel={selectedProductPresentation?.product_presentation_name ?? undefined}
                    />


                  </TabsContent>

                </Tabs>

              </div>

              {/* RIGHT: prices */}
              <div className="w-[520px] shrink-0 border-l pl-4 overflow-y-auto flex flex-col gap-2">
                <p className="text-sm font-medium">Precios</p>
                {selectedProductPresentation?.product_presentation_id ? (
                  <ManageProductPrices
                    key={selectedProductPresentation.product_presentation_id}
                    mode="inline"
                    productPresentationId={selectedProductPresentation.product_presentation_id}
                    finalCost={{
                      final_cost_total: finalCostTotal || null,
                      final_cost_per_unit: finalCostPerUnit || null,
                      final_cost_per_bulk: finalCostPerBulk || null,
                    }}
                    bulkQuantityEquivalence={selectedProductPresentation?.bulk_quantity_equivalence ?? null}
                    sellUnit={selectedProductPresentation?.sell_unit ?? null}
                    presentationName={selectedProductPresentation?.product_presentation_name ?? null}
                  />
                ) : (
                  <div className="flex-1 flex items-center justify-center text-sm text-muted-foreground text-center py-8">
                    Seleccioná un envase para gestionar precios
                  </div>
                )}
              </div>

            </div>
          </>
        ) : (
          <div className="w-full h-full text-center my-auto">
            Seleccionar un producto
          </div>
        )}

        <DialogFooter
          className={` mt-auto translate-y-6 sticky bottom-0 right-0 bg-white border-t-1 border-t-gray-200 py-4`}
        >
          {selectedProduct?.updated_at && (
            <span className="mr-auto h-full my-auto">
              Ultima actualización: {selectedProduct.updated_at}
            </span>
          )}

          {/* <DialogClose asChild>
            <Button disabled={createLotMutation.isLoading} variant="outline">
            Cancelar
            </Button>
          </DialogClose> */}

          {Object.keys(selectedProduct).length > 0 && (
            <>
              {pendingConfirm && (
                <span className="mr-auto text-sm text-amber-600 font-medium">
                  ⚠️ No está asignado el total del stock a las distintas localizaciones. ¿Deseás continuar de todas formas?
                </span>
              )}

              <DialogClose asChild>
                <Button disabled={loading} variant={"outline"} onClick={() => {
                  setSelectedProduct({} as Product);
                  setFormData(emptyLot);
                  setIsEditing(false);
                }}>
                  Cancelar
                </Button>
              </DialogClose>

              {pendingConfirm ? (
                <>
                  <Button variant="outline" onClick={() => setPendingConfirm(false)}>
                    Volver
                  </Button>
                  <Button disabled={loading} variant="destructive" onClick={doSubmit}>
                    {loading ? "Agregando..." : "Continuar sin asignar"}
                  </Button>
                </>
              ) : (
                <Button disabled={loading} onClick={handleSubmit}>
                  {loading ? "Agregando..." : "Agregar"}
                </Button>
              )}
            </>
          )}

        </DialogFooter>
      </DialogContent >
    </Dialog >
  );
}

