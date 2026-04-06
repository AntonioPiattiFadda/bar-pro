import { useEffect, useState } from "react";
import type { SellType, SellUnit } from "@/types";
import { Button } from "@/components/ui/button";
import { Pencil } from "lucide-react";
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetFooter,
    SheetHeader,
    SheetTitle,
    SheetTrigger,
    SheetClose,
} from "@/components/ui/sheet";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { getProductPresentation, updateProductPresentation } from "@/service/productPresentations";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

interface ProductPresentationEditSheetProps {
    product_presentation_id: number | null;
    onUpdated: () => void;
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
}

const emptyForm = {
    product_presentation_name: "",
    short_code: null as number | null,
    bulk_quantity_equivalence: null as number | null,
    sell_type: "MINOR" as SellType,
    sell_unit: "BY_UNIT" as SellUnit,
    auto_stock_calc: true,
    sort_order: 0,
};

export function ProductPresentationEditSheet({ product_presentation_id, onUpdated, open: openProp, onOpenChange }: ProductPresentationEditSheetProps) {
    const [internalOpen, setInternalOpen] = useState(false);
    const open = openProp !== undefined ? openProp : internalOpen;
    const setOpen = (val: boolean) => {
        setInternalOpen(val);
        onOpenChange?.(val);
    };
    const [isSaving, setIsSaving] = useState(false);
    const uid = product_presentation_id ?? "new";
    const queryClient = useQueryClient();

    const [formData, setFormData] = useState(emptyForm);

    const { data, isLoading } = useQuery({
        queryKey: ["product_presentation", product_presentation_id],
        queryFn: async () => {
            const { presentation: fetched } = await getProductPresentation(product_presentation_id);
            return fetched;
        },
        enabled: open && !!product_presentation_id,
    });

    useEffect(() => {
        if (!data) return;
        setFormData({
            product_presentation_name: data.product_presentation_name ?? "",
            short_code: data.short_code ?? null,
            bulk_quantity_equivalence: data.bulk_quantity_equivalence ?? null,
            sell_type: (data.sell_type ?? "MINOR") as SellType,
            sell_unit: (data.sell_unit ?? "BY_UNIT") as SellUnit,
            auto_stock_calc: data.auto_stock_calc ?? true,
            sort_order: data.sort_order ?? 0,
        });
    }, [data]);

    const handleSave = async () => {
        if (!product_presentation_id) return;
        try {
            setIsSaving(true);
            await updateProductPresentation(product_presentation_id, formData);

            await queryClient.invalidateQueries({ queryKey: ["product_presentation", product_presentation_id] });
            onUpdated();

            toast.success("Envase actualizado correctamente.");
            setOpen(false);
        } catch (e: unknown) {
            const message = e instanceof Error ? e.message : "Intentá nuevamente más tarde.";
            toast.error("Error al actualizar el envase: " + message);
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <Sheet open={open} onOpenChange={setOpen}>
            {openProp === undefined && (
                <SheetTrigger asChild>
                    <Button variant="outline" size="icon">
                        <Pencil className="w-4 h-4" />
                    </Button>
                </SheetTrigger>
            )}
            <SheetContent className="sm:max-w-[425px]" side="right">
                <SheetHeader>
                    <SheetTitle>Modificar envase</SheetTitle>
                    <SheetDescription>
                        Editá los datos de este envase del producto.
                    </SheetDescription>
                </SheetHeader>

                {isLoading ? (
                    <div className="mt-4 text-sm text-muted-foreground">Cargando...</div>
                ) : (
                    <div className="mt-4 flex flex-col gap-4">
                        <div className="flex flex-col gap-2">
                            <Label htmlFor="presentation_name">Nombre</Label>
                            <Input
                                id="presentation_name"
                                value={formData.product_presentation_name}
                                onChange={(e) => setFormData((p) => ({ ...p, product_presentation_name: e.target.value }))}
                                placeholder="Nombre del envase"
                            />
                        </div>

                        <div className="flex flex-col gap-2">
                            <Label htmlFor="short_code">Código corto</Label>
                            <Input
                                id="short_code"
                                type="number"
                                value={formData.short_code === null ? "" : String(formData.short_code)}
                                onChange={(e) => setFormData((p) => ({ ...p, short_code: e.target.value === "" ? null : Number(e.target.value) }))}
                                placeholder="Código corto"
                            />
                        </div>

                        <div className="flex flex-col gap-2">
                            <Label htmlFor="bulk_quantity_equivalence">Conformación del envase</Label>
                            <Input
                                id="bulk_quantity_equivalence"
                                type="number"
                                value={formData.bulk_quantity_equivalence === null ? "" : String(formData.bulk_quantity_equivalence)}
                                onChange={(e) => setFormData((p) => ({ ...p, bulk_quantity_equivalence: e.target.value === "" ? null : Number(e.target.value) }))}
                                placeholder="Unidad/Kg por envase"
                            />
                        </div>

                        <div className="flex flex-col gap-2">
                            <Label>Tipo de venta</Label>
                            <RadioGroup
                                value={formData.sell_type}
                                onValueChange={(value) => setFormData((p) => ({ ...p, sell_type: value as SellType }))}
                            >
                                <div className="flex items-center gap-3">
                                    <RadioGroupItem value="MINOR" id={`sell-type-minor-${uid}`} />
                                    <Label htmlFor={`sell-type-minor-${uid}`}>Minorista</Label>
                                </div>
                                <div className="flex items-center gap-3">
                                    <RadioGroupItem value="MAYOR" id={`sell-type-mayor-${uid}`} />
                                    <Label htmlFor={`sell-type-mayor-${uid}`}>Mayorista</Label>
                                </div>
                            </RadioGroup>
                        </div>

                        <div className="flex flex-col gap-2">
                            <Label>Unidad de venta</Label>
                            <RadioGroup
                                value={formData.sell_unit}
                                onValueChange={(value) => setFormData((p) => ({ ...p, sell_unit: value as SellUnit }))}
                            >
                                <div className="flex items-center gap-3">
                                    <RadioGroupItem value="BY_UNIT" id={`sell-unit-byunit-${uid}`} />
                                    <Label htmlFor={`sell-unit-byunit-${uid}`}>Por unidad</Label>
                                </div>
                                <div className="flex items-center gap-3">
                                    <RadioGroupItem value="BY_WEIGHT" id={`sell-unit-byweight-${uid}`} />
                                    <Label htmlFor={`sell-unit-byweight-${uid}`}>Por peso</Label>
                                </div>
                            </RadioGroup>
                        </div>

                        <div className="flex flex-col gap-2">
                            <Label>Cálculo de stock</Label>
                            <RadioGroup
                                value={formData.auto_stock_calc ? "true" : "false"}
                                onValueChange={(value) => setFormData((p) => ({ ...p, auto_stock_calc: value === "true" }))}
                            >
                                <div className="flex items-center gap-3">
                                    <RadioGroupItem value="true" id={`asc-auto-${uid}`} />
                                    <Label htmlFor={`asc-auto-${uid}`}>Automático (stock base ÷ conformación del envase)</Label>
                                </div>
                                <div className="flex items-center gap-3">
                                    <RadioGroupItem value="false" id={`asc-explicit-${uid}`} />
                                    <Label htmlFor={`asc-explicit-${uid}`}>Explícito (fracción con costo)</Label>
                                </div>
                            </RadioGroup>
                        </div>
                    </div>
                )}

                <SheetFooter className="mt-6">
                    <SheetClose asChild>
                        <Button variant="outline" disabled={isSaving}>Cancelar</Button>
                    </SheetClose>
                    <Button onClick={handleSave} disabled={isSaving || isLoading || !formData.product_presentation_name}>
                        {isSaving ? "Guardando..." : "Guardar cambios"}
                    </Button>
                </SheetFooter>
            </SheetContent>
        </Sheet>
    );
}
