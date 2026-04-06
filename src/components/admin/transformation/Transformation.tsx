import { MoneyInput } from "@/components/admin/ui/MoneyInput"
import { Button } from "@/components/ui/button"
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { SidebarMenuButton } from "@/components/ui/sidebar"
import { Textarea } from "@/components/ui/textarea"
import { useInvalidateStockQueries } from "@/hooks/useInvalidateStockQueries"
import { calcFromTotal, calcFromUnit, type CostGroup } from "@/pages/admin/stock/components/lotBtns/costCalculations"
import { createTransformation } from "@/service/transformations"
import type { Location } from "@/types/locations"
import type { ProductPresentation } from "@/types/productPresentation"
import type { Transformation } from "@/types/transformation"
import type { TransformationExtraCost } from "@/types/transformationExtraCosts"
import type { TransformationItems } from "@/types/transformationItems"
import { distributeEquallyToItems, generateNewFromItem, generateNewToItem, type ToItem } from "@/utils/transformationUtils"
import { getLotData } from "@/utils/stock"
import type { Lot } from "@/types/lots"
import { useMutation } from "@tanstack/react-query"
import { useEffect, useState } from "react"
import { ArrowLeftRight, Plus, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { LocationSelectorRoot, SelectLocation } from "../selectors/locationSelector"
import { ConfirmCloseDialog } from "@/components/ui/confirm-close-dialog"
import { UseLocationsContext } from "@/contexts/LocationsContext"
import { useSearchParams } from "react-router-dom"
import { TransformationFromItems } from "./TransformationFromItems"
import { TransformationToItems } from "./TransformationToItems"

type LocalTransformationExtraCost = TransformationExtraCost & {
    total: number; // UI-only derived field
};

export function Transformation({
    isShortCut,
    disabled = false,
    initialPresentation,
    productName,
}: {
    isShortCut?: boolean
    disabled?: boolean
    initialPresentation?: Pick<ProductPresentation, 'product_presentation_id' | 'product_presentation_name' | 'bulk_quantity_equivalence' | 'sell_unit' | 'auto_stock_calc' | 'lots' | 'product_id'>
    productName?: string
}) {
    const [open, setOpen] = useState(false)
    const [confirmClose, setConfirmClose] = useState(false)
    const invalidateStock = useInvalidateStockQueries()
    const [selectedLocation, setSelectedLocation] = useState<Pick<Location, 'location_id' | 'name' | 'type'> | null>(null)
    const [searchParams] = useSearchParams()
    const { locations } = UseLocationsContext()
    const locationColor = selectedLocation
        ? (locations.find(l => l.location_id === selectedLocation.location_id) as Location & { location_colors?: { location_color?: string } })?.location_colors?.location_color ?? null
        : null

    // Auto-resolve location from ?loc= URL param when dialog opens
    useEffect(() => {
        if (!open || locations.length === 0) return;
        const locParam = searchParams.get('loc');
        if (locParam) {
            const found = locations.find(l => l.location_id.toString() === locParam);
            if (found) setSelectedLocation(found);
        }
    }, [open, locations]);

    // Auto-select first lot when location is set and initialPresentation is provided
    useEffect(() => {
        if (!selectedLocation || !initialPresentation) return;
        setFromTransformationItems(prev => prev.map(item => {
            if (item.lot_id != null) return item; // already has a lot
            const lots = (initialPresentation.lots ?? []) as Lot[]
            const firstLot = lots.find(lot =>
                lot.stock?.some(s => Number(s.location_id) === Number(selectedLocation.location_id))
            )
            if (!firstLot) return item;
            const lotData = getLotData(lots, firstLot.lot_id, Number(selectedLocation.location_id))
            return {
                ...item,
                lot_id: firstLot.lot_id,
                stock_id: lotData.stock_id ?? null,
                max_quantity: lotData.max_quantity ?? null,
                final_cost_per_unit: lotData.final_cost_per_unit ?? 0,
            }
        }))
    }, [selectedLocation]);

    const newTransformationId = Math.floor(Math.random() * 1000000)

    const [fromTransformationItems, setFromTransformationItems] = useState<TransformationItems[]>([
        generateNewFromItem(newTransformationId, initialPresentation, productName)
    ])

    const [transformation, setTransformation] = useState<Omit<Transformation, 'created_at'>>({
        transformation_id: newTransformationId,
        transformation_cost: 0,
        notes: "",
        transformation_type: 'TRANSFORMATION',
        created_by: "",
    })

    const [toTransformationItems, setToTransformationItems] = useState<ToItem[]>([
        generateNewToItem(newTransformationId, 100)
    ])

    const [extraCosts, setExtraCosts] = useState<LocalTransformationExtraCost[]>([])

    const round2 = (n: number) => Math.round(n * 100) / 100;

    // Total output base units — used for per_unit ↔ total cross-calc on extra costs
    const totalOutputUnits = toTransformationItems.reduce((acc, item) =>
        acc + (item.quantity_in_base_units ?? ((item.quantity || 0) * (item.bulk_quantity_equivalence || 1))), 0)

    // Derived costs — computed from state, not stored
    const fromTotalCost = fromTransformationItems.reduce((acc, item) => {
        const qtyBase = item.quantity_in_base_units ?? ((item.quantity || 0) * (item.bulk_quantity_equivalence || 1))
        return acc + (item.final_cost_per_unit || 0) * qtyBase
    }, 0)
    const transformationTotalCost = round2(extraCosts.reduce((sum, ec) => sum + ec.total, 0))
    const totalToCost = fromTotalCost + transformationTotalCost

    // Percentage validation
    const toPercentageSum = toTransformationItems.reduce((acc, item) => acc + item.percentage, 0)
    const percentageExceeds100 = toPercentageSum > 100

    // When TO item quantities change, recompute each extra cost's total from its per_unit
    useEffect(() => {
        if (extraCosts.length === 0) return;
        setExtraCosts(prev => prev.map(ec => ({
            ...ec,
            total: round2(ec.cost_per_unit * totalOutputUnits),
        })));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [totalOutputUnits]);

    const handleAddExtraCost = () => {
        setExtraCosts(prev => {
            const next = [...prev, {
                transformation_extra_cost_id: 0,
                transformation_id: newTransformationId,
                extra_cost_preset_id: null,
                extra_cost_name: '',
                cost_per_unit: 0,
                total: 0,
            }];
            const newTotal = round2(next.reduce((sum, ec) => sum + ec.total, 0));
            setToTransformationItems(distributeEquallyToItems(toTransformationItems, fromTotalCost + newTotal));
            return next;
        });
    };

    const handleRemoveExtraCost = (index: number) => {
        setExtraCosts(prev => {
            const next = prev.filter((_, i) => i !== index);
            const newTotal = round2(next.reduce((sum, ec) => sum + ec.total, 0));
            setToTransformationItems(distributeEquallyToItems(toTransformationItems, fromTotalCost + newTotal));
            return next;
        });
    };

    const handleUpdateExtraCost = (index: number, field: 'per_unit' | 'total', value: number) => {
        if (totalOutputUnits === 0) {
            toast.error("Ingresá las unidades del destino antes de asignar costos extra");
            return;
        }
        setExtraCosts(prev => {
            const next = prev.map((ec, i) => {
                if (i !== index) return ec;
                const cost: CostGroup = field === 'per_unit'
                    ? calcFromUnit(value, totalOutputUnits, 1)
                    : calcFromTotal(value, totalOutputUnits, 1);
                return { ...ec, cost_per_unit: cost.per_unit, total: cost.total };
            });
            const newTotal = round2(next.reduce((sum, ec) => sum + ec.total, 0));
            setToTransformationItems(distributeEquallyToItems(toTransformationItems, fromTotalCost + newTotal));
            return next;
        });
    };

    const handleExtraCostNameChange = (index: number, name: string) => {
        setExtraCosts(prev => prev.map((ec, i) => i === index ? { ...ec, extra_cost_name: name } : ec));
    };

    const handleResetTransformationItems = () => {
        setFromTransformationItems([generateNewFromItem(newTransformationId, initialPresentation, productName)])
        setToTransformationItems([generateNewToItem(newTransformationId, 100)])
        setExtraCosts([])
    }

    const transformationMutation = useMutation({
        mutationFn: () => {
            const dbExtraCosts = extraCosts.map(({ extra_cost_preset_id, extra_cost_name, cost_per_unit }) => ({
                extra_cost_preset_id,
                extra_cost_name,
                cost_per_unit,
            }));
            return createTransformation(
                { ...transformation, transformation_cost: transformationTotalCost },
                fromTransformationItems,
                toTransformationItems,
                selectedLocation?.location_id || 0,
                dbExtraCosts,
            );
        },
        onSuccess: () => {
            toast.success("Transformación creada correctamente")
            handleResetTransformationItems()
            setOpen(false)
            invalidateStock()
        },
        onError: (error: { message: string }) => {
            toast.error(error.message || "Error al crear la transformación")
        },
    })

    const handleSubmit = () => {
        const missingFromFields = fromTransformationItems.some(
            item => !item.product_id || !item.product_presentation_id || !item.lot_id || !item.quantity
        )
        if (missingFromFields) {
            toast.error("Completá todos los campos de los ítems de origen")
            return
        }
        const missingToFields = toTransformationItems.some(
            item => !item.product_id || !item.product_presentation_id || !item.quantity
        )
        if (missingToFields) {
            toast.error("Completá todos los campos de los ítems de destino")
            return
        }
        if (percentageExceeds100) {
            toast.error("La suma de porcentajes no puede superar el 100%")
            return
        }
        const unnamedCost = extraCosts.find(ec => !ec.extra_cost_name.trim())
        if (unnamedCost) {
            toast.error("Todos los costos extra deben tener un nombre")
            return
        }
        transformationMutation.mutate()
    }

    const handleCloseRequest = () => {
        const hasData =
            fromTransformationItems.some(i => i.product_id || i.lot_id || i.quantity) ||
            toTransformationItems.some(i => i.product_id || i.quantity) ||
            extraCosts.length > 0
        if (!hasData) {
            setOpen(false)
            return
        }
        setConfirmClose(true)
    }

    const handleConfirmClose = () => {
        setConfirmClose(false)
        handleResetTransformationItems()
        setSelectedLocation(null)
        setOpen(false)
    }

    return (
        <Dialog open={open} onOpenChange={(next) => { if (next) setOpen(true); else handleCloseRequest() }}>
            <form>
                <DialogTrigger asChild>
                    {isShortCut ? (
                        <SidebarMenuButton>Transformación</SidebarMenuButton>
                    ) : (
                        <Button
                            size="icon"
                            className="border border-gray-200"
                            disabled={disabled}
                            variant="outline"
                        >
                            <ArrowLeftRight className="w-4 h-4" />
                        </Button>
                    )}
                </DialogTrigger>
                <DialogContent
                    className=""
                    onInteractOutside={(e) => e.preventDefault()}
                    style={locationColor ? { borderColor: locationColor, borderWidth: '4px', borderStyle: 'solid' } : undefined}
                >
                    <DialogHeader>
                        <DialogTitle>Transformacion</DialogTitle>
                        <DialogDescription>
                            Realiza transformaciones de productos aquí.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="w-64">
                        <LocationSelectorRoot
                            value={selectedLocation}
                            onChange={(location) => {
                                setSelectedLocation(location)
                                handleResetTransformationItems()
                            }}
                        >
                            <SelectLocation />
                        </LocationSelectorRoot>
                    </div>

                    {selectedLocation && (<>
                        <div className="relative grid grid-cols-3 gap-2 border border-gray-200 rounded-lg">
                            <TransformationFromItems
                                fromTransformationItems={fromTransformationItems}
                                setFromTransformationItems={setFromTransformationItems}
                                setToTransformationItems={setToTransformationItems}
                                selectedLocation={selectedLocation}
                                transformationCost={transformation.transformation_cost}
                                newTransformationId={newTransformationId}
                            />

                            {/* Middle column */}
                            <div className="p-4 border-r border-l border-gray-200 flex flex-col gap-2">

                                {/* Extra costs header */}
                                <div className="flex items-center gap-2">
                                    <Label className="flex-1">Costos extra</Label>
                                    <Button type="button" size="icon" variant="ghost" className="h-6 w-6" disabled={!selectedLocation} onClick={handleAddExtraCost}>
                                        <Plus className="h-3.5 w-3.5" />
                                    </Button>
                                </div>

                                {/* Column headers */}
                                {extraCosts.length > 0 && (
                                    <div className="grid grid-cols-3 gap-1 px-1">
                                        <span className="text-xs text-muted-foreground">Nombre</span>
                                        <span className="text-xs text-muted-foreground text-center">Por unidad</span>
                                        <span className="text-xs text-muted-foreground text-center">Total</span>
                                    </div>
                                )}

                                {extraCosts.map((ec, index) => (
                                    <div key={index} className="grid grid-cols-3 gap-1 items-center">
                                        <Input
                                            placeholder="Ej: Mano de obra"
                                            value={ec.extra_cost_name}
                                            onChange={(e) => handleExtraCostNameChange(index, e.target.value)}
                                            className="h-8 text-xs"
                                            disabled={!selectedLocation}
                                        />
                                        <MoneyInput
                                            value={ec.cost_per_unit || undefined}
                                            onChange={(v) => handleUpdateExtraCost(index, 'per_unit', v ?? 0)}
                                            disabled={!selectedLocation}
                                        />
                                        <div className="flex items-center gap-1">
                                            <MoneyInput
                                                value={ec.total || undefined}
                                                onChange={(v) => handleUpdateExtraCost(index, 'total', v ?? 0)}
                                                disabled={!selectedLocation}
                                            />
                                            <Button type="button" size="icon" variant="ghost" className="h-8 w-8 shrink-0 text-muted-foreground hover:text-destructive" onClick={() => handleRemoveExtraCost(index)}>
                                                <Trash2 className="h-3.5 w-3.5" />
                                            </Button>
                                        </div>
                                    </div>
                                ))}

                                {/* Total */}
                                <div className="flex justify-between items-center border-t pt-2 mt-1">
                                    <span className="text-xs font-medium text-muted-foreground">Total costos extra</span>
                                    <span className="text-sm font-semibold">${transformationTotalCost.toFixed(2)}</span>
                                </div>

                                <Label>Notas</Label>
                                <Textarea
                                    value={transformation.notes}
                                    onChange={(e) => {
                                        setTransformation(prev => ({ ...prev, notes: (e.target as HTMLTextAreaElement).value }))
                                    }}
                                />
                            </div>

                            <TransformationToItems
                                toTransformationItems={toTransformationItems}
                                setToTransformationItems={setToTransformationItems}
                                selectedLocation={selectedLocation}
                                totalToCost={totalToCost}
                                newTransformationId={newTransformationId}
                                fromTransformationItems={fromTransformationItems}
                            />
                        </div>

                        <DialogFooter>
                            <Button
                                type="button"
                                disabled={transformationMutation.isLoading}
                                onClick={handleSubmit}
                            >
                                {transformationMutation.isLoading ? "Transformando..." : "Transformar"}
                            </Button>
                        </DialogFooter>
                    </>
                    )}
                </DialogContent>
            </form>
            <ConfirmCloseDialog
                open={confirmClose}
                title="¿Cerrar transformación?"
                description="Perderás toda la información ingresada."
                onConfirm={handleConfirmClose}
                onCancel={() => setConfirmClose(false)}
            />
        </Dialog>
    )
}
