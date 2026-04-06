/* eslint-disable @typescript-eslint/no-explicit-any */
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectLabel,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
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
import { createProductPresentation, getProductPresentations, updateProductPresentation } from "@/service/productPresentations";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useInvalidateStockQueries } from "@/hooks/useInvalidateStockQueries";
import { Pencil, PlusCircle, X } from "lucide-react";
import {
    createContext,
    useContext,
    useEffect,
    useMemo,
    useState,
    type ReactNode,
} from "react";
import ProductSelector from "./productSelector";
import type { Product } from "@/types/products";
import { toast } from "sonner";
import { debounce } from "lodash";
import type { ProductPresentation } from "@/types/productPresentation";
import { sliceLongNames } from "@/utils";
import { Label } from "@/components/ui/label";
import type { SellType, SellUnit } from "@/types";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

// ---------- Context ----------
interface ProductPresentationSelectorContextType {
    value: Partial<ProductPresentation> | null;
    onChange: (id: Partial<ProductPresentation> | null) => void;
    disabled: boolean;
    presentations: Partial<ProductPresentation>[];
    isLoading: boolean;
    productId: number | null;
    shortCode: number | null;
    onChangeCode: (code: number | null) => void;
    locationId: number | null;
}

const ProductPresentationSelectorContext =
    createContext<ProductPresentationSelectorContextType | null>(null);

function useProductPresentationSelectorContext() {
    const ctx = useContext(ProductPresentationSelectorContext);
    if (!ctx)
        throw new Error(
            "ProductPresentationSelector components must be used inside Root"
        );
    return ctx;
}

// ---------- Root ----------
interface RootProps {
    productId: number | null;
    value: Partial<ProductPresentation> | null;
    onChange: (id: Partial<ProductPresentation> | null) => void;
    disabled?: boolean;
    children: ReactNode;
    isFetchWithLots?: boolean;
    isFetchedWithLotContainersLocation?: boolean;
    locationId: number | null;
}



const ProductPresentationSelectorRoot = ({
    productId,
    value,
    onChange,
    disabled = false,
    children,
    isFetchWithLots = false,
    isFetchedWithLotContainersLocation = false,
    locationId,
}: RootProps) => {

    const { data: presentations, isLoading, isError, error } = useQuery({
        queryKey: ["product_presentations", productId, locationId, isFetchWithLots, isFetchedWithLotContainersLocation],
        queryFn: async () => {
            const response = await getProductPresentations(productId, isFetchWithLots, isFetchedWithLotContainersLocation, locationId);
            return response as any[];
        },
        enabled: !!productId,
    });

    const [shortCode, setShortCode] = useState<number | null>(value?.short_code ?? null);

    useEffect(() => {
        if (value === null) setShortCode(null);
    }, [value]);

    useEffect(() => {
        if (!presentations || value !== null) return;
        if (shortCode === null) return;
        const matched = presentations.find((p) => p.short_code === shortCode);
        if (matched) onChange(matched);
    }, [presentations]);

    // When fresh data loads and there's a pre-filled value, sync it so lots/stock are up to date
    useEffect(() => {
        if (!presentations || presentations.length === 0) return;
        if (!value?.product_presentation_id) return;
        const matched = presentations.find(p => p.product_presentation_id === value.product_presentation_id);
        if (matched && matched !== value) onChange(matched);
    }, [presentations]); // eslint-disable-line react-hooks/exhaustive-deps

    if (isError) {
        return <div>Error loading product presentations: {error instanceof Error ? error.message : 'Unknown error'}</div>;
    }

    return (
        <ProductPresentationSelectorContext.Provider
            value={{
                value,
                onChange,
                disabled,
                presentations: presentations ?? [],
                isLoading,
                productId,
                shortCode,
                onChangeCode: setShortCode,
                locationId,


            }}
        >
            <div className="flex items-center gap-2 w-full h-10">{children}</div>
        </ProductPresentationSelectorContext.Provider>
    );
};

// ---------- Select ----------
const SelectProductPresentation = ({ children }: {
    children?: ReactNode;
}) => {
    const { value, onChange, disabled, presentations, isLoading, shortCode, onChangeCode, locationId } =
        useProductPresentationSelectorContext();


    const handleShortCodeMatch = (shortCode: number | null) => {
        if (shortCode === null) return;
        const matched = presentations.find((p) => p.short_code === shortCode);
        if (matched) {
            debouncedToast.cancel();
            onChange(matched);
        } else {
            onChange(null);
            debouncedToast(`No se encontró un envase con ese código: ${shortCode}`);
        }
    };

    const debouncedToast = useMemo(
        () =>
            debounce((msg: string) => {
                toast(`${msg}`, {
                    icon: "⚠️",
                });
            }, 500),
        []
    );

    if (isLoading) {
        return (
            <Input
                className="h-10"
                placeholder="Buscando presentaciones..."
                disabled
            />
        );
    }



    return (
        <>
            <div className="flex w-full border border-gray-200 rounded-md ">

                <div className="flex items-center border-r border-gray-200 shrink-0">
                    <span className="px-2 text-xs text-muted-foreground font-medium whitespace-nowrap select-none">Cód.</span>
                    <Input
                        className={`border-none h-9 w-14 px-1`}
                        value={shortCode === null ? "" : String(shortCode)}
                        placeholder="---"
                        onChange={(e) => {
                            const value = e.target.value;
                            onChangeCode(Number(value) || null);
                            handleShortCodeMatch(Number(value) || null);
                        }}
                    />
                </div>

                <Select
                    disabled={disabled}
                    value={value === null ? "" : String(value.product_presentation_id)}
                    onValueChange={(val) => {
                        onChange(val === "" ? null : presentations.find((p) => p.product_presentation_id === Number(val)) || null);
                        onChangeCode(presentations.find((p) => p.product_presentation_id === Number(val))?.short_code || null);
                    }}
                >
                    <SelectTrigger className="h-11 w-full">
                        <SelectValue placeholder="Seleccionar envase" />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectGroup>
                            <SelectLabel>Envases</SelectLabel>
                            {presentations?.map((p) => {
                                const hasStock = p.lots?.some(lot => lot.stock && lot.stock.length > 0);
                                return <SelectItem
                                    key={p.product_presentation_id}
                                    value={String(p.product_presentation_id)}
                                >

                                    {`${p.short_code ? `${p.short_code} - ` : ''}`} {sliceLongNames(15, p.product_presentation_name)}   {`${p.bulk_quantity_equivalence ? `x${p.bulk_quantity_equivalence}` : ''}`} {hasStock || !locationId ? '' : '(S/S)'}  {`${p.sell_unit === 'BY_UNIT' ? `Un` : 'Kg'}`}
                                </SelectItem>
                            })}
                        </SelectGroup>
                    </SelectContent>
                </Select>

            </div>

            {/* <Input
                className={`border border-gray-200 h-9 w-22 `}
                value={presentations.find((p) => p.product_presentation_id === value?.product_presentation_id)?.bulk_quantity_equivalence ?? ''}
                placeholder="Unidad/Kg por envase"
                disabled

            /> */}

            {children}
        </>
    );
};

const CancelProductPresentationSelection = () => {
    const { value, onChange, onChangeCode } =
        useProductPresentationSelectorContext();

    return value && (
        <Button
            variant="ghost"
            size="icon"
            onClick={() => {
                onChangeCode(null);
                onChange(null)
            }}
            className="text-red-500 hover:text-red-700 h-9"
        >
            <X className="w-5 h-5" />
        </Button>
    )

}

// ---------- Create ----------
// @deprecated Use CreateProductPresentationManager instead
const CreateProductPresentation = ({
    isShortCut = false,
}: {
    isShortCut?: boolean;
}) => {
    const { onChange, disabled, productId } = useProductPresentationSelectorContext();
    const queryClient = useQueryClient();
    const invalidateStock = useInvalidateStockQueries();

    const [newPresentation, setNewPresentation] = useState("");
    const [product, setProduct] = useState<Product>({} as Product);
    const [newShortCode, setNewShortCode] = useState<number | null>(null);
    const [newBulkQuantityEquivalence, setNewBulkQuantityEquivalence] = useState<number | null>(null);
    const [open, setOpen] = useState(false);
    const [sellType, setSellType] = useState<SellType>("MINOR");
    const [sellUnit, setSellUnit] = useState<SellUnit>("BY_UNIT");
    const [autoStockCalc, setAutoStockCalc] = useState(true);

    const createMutation = useMutation({
        mutationFn: async (data: {
            name: string;
            shortCode: number | null;
            productId: number;
            bulkQuantityEquivalence: number | null;
            sellType: SellType;
            sellUnit: SellUnit;
            autoStockCalc: boolean;
        }) => {
            return await createProductPresentation(data.name, data.shortCode, data.productId, data.bulkQuantityEquivalence, data.sellType, data.sellUnit, data.autoStockCalc);
        },
        onSuccess: (data) => {
            queryClient.invalidateQueries({
                queryKey: ["product_presentations", productId ? productId : product?.product_id],
            });
            invalidateStock();
            onChange(data);
            setOpen(false);
            setNewPresentation("");
            setNewShortCode(null);
            setAutoStockCalc(true);
            if (isShortCut) {
                toast("Envase creado", { icon: "✅" });
            }
        },
        onError: (error: any) => {
            toast(error.message, {
                icon: "⚠️",
            });
        },
    });

    const handleCreate = async () => {
        if (!newPresentation || (productId === null && !product?.product_id)) return;
        try {
            await createMutation.mutateAsync({
                name: newPresentation,
                shortCode: newShortCode,
                productId: productId ? productId : product.product_id || 0,
                bulkQuantityEquivalence: newBulkQuantityEquivalence,
                sellType: sellType,
                sellUnit: sellUnit,
                autoStockCalc: autoStockCalc,
            });
        } catch (err) {
            console.error("Error creating presentation:", err);
        }
    };

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                {isShortCut ? (
                    <SidebarMenuButton>Envase</SidebarMenuButton>
                ) : (
                    <Button
                        size={'icon'}
                        className="border border-gray-200"
                        disabled={disabled}
                        variant="outline"
                    >
                        <PlusCircle className="w-5 h-5 " />
                    </Button>
                )}
            </DialogTrigger>

            <DialogContent className="sm:max-w-[425px]">
                <DialogHeader>
                    <DialogTitle>Crear nuevo envase</DialogTitle>
                    <DialogDescription>
                        Ingresá el nombre del envase del producto.
                    </DialogDescription>
                </DialogHeader>

                {productId === null && (
                    <>
                        <Label className="mt-2 mb-1">Producto</Label>
                        <ProductSelector value={product} onChange={setProduct} />
                    </>
                )}

                <div className="flex flex-col gap-2">
                    <Label className="mt-1">Nombre</Label>
                    <Input
                        value={newPresentation}
                        disabled={createMutation.isLoading}
                        onChange={(e) => setNewPresentation(e.target.value)}
                        placeholder="Nombre del envase"
                    />
                </div>

                <div className="flex flex-col gap-2">
                    <Label className="mt-1">Código corto</Label>
                    <Input
                        value={newShortCode === null ? "" : String(newShortCode)}
                        type="number"
                        disabled={createMutation.isLoading}
                        onChange={(e) => setNewShortCode(e.target.value === "" ? null : Number(e.target.value))}
                        placeholder="Código corto"
                    />
                </div>

                <div className="flex flex-col gap-2">
                    <Label className="mt-1">Tipo de venta</Label>
                    <RadioGroup
                        defaultValue="MINOR"
                        onValueChange={(value) => setSellType(value as SellType)}
                        value={sellType}
                    >
                        <div className="flex items-center gap-3">
                            <RadioGroupItem value="MINOR" id="pp-create-r1" />
                            <Label htmlFor="pp-create-r1">Minorista</Label>
                        </div>
                        <div className="flex items-center gap-3">
                            <RadioGroupItem value="MAYOR" id="pp-create-r2" />
                            <Label htmlFor="pp-create-r2">Mayorista</Label>
                        </div>
                    </RadioGroup>
                </div>

                <div className="flex flex-col gap-2">
                    <Label className="mt-1">Unidad de venta</Label>
                    <RadioGroup
                        defaultValue="BY_UNIT"
                        onValueChange={(value) => setSellUnit(value as SellUnit)}
                        value={sellUnit}
                    >
                        <div className="flex items-center gap-3">
                            <RadioGroupItem value="BY_UNIT" id="pp-create-u1" />
                            <Label htmlFor="pp-create-u1">Por unidad</Label>
                        </div>
                        <div className="flex items-center gap-3">
                            <RadioGroupItem value="BY_WEIGHT" id="pp-create-u2" />
                            <Label htmlFor="pp-create-u2">Por peso</Label>
                        </div>
                    </RadioGroup>
                </div>

                <div className="flex flex-col gap-2">
                    <Label className="mt-1">Cálculo de stock</Label>
                    <RadioGroup
                        value={autoStockCalc ? "true" : "false"}
                        onValueChange={(value) => setAutoStockCalc(value === "true")}
                    >
                        <div className="flex items-center gap-3">
                            <RadioGroupItem value="true" id="pp-create-asc1" />
                            <Label htmlFor="pp-create-asc1">Automático (stock base ÷ conformación del envase)</Label>
                        </div>
                        <div className="flex items-center gap-3">
                            <RadioGroupItem value="false" id="pp-create-asc2" />
                            <Label htmlFor="pp-create-asc2">Explícito (fracción con costo)</Label>
                        </div>
                    </RadioGroup>
                </div>

                <div className="flex flex-col gap-2">
                    <Label className="mt-1">Conformación del envase</Label>
                    <Input
                        value={newBulkQuantityEquivalence === null ? "" : String(newBulkQuantityEquivalence)}
                        type="number"
                        disabled={createMutation.isLoading}
                        onChange={(e) => setNewBulkQuantityEquivalence(e.target.value === "" ? null : Number(e.target.value))}
                        placeholder="Unidad/Kg por envase"
                    />
                </div>



                <DialogFooter>
                    <Button
                        disabled={createMutation.isLoading}
                        variant="outline"
                        onClick={() => setOpen(false)}
                    >
                        Cancelar
                    </Button>
                    <Button
                        disabled={createMutation.isLoading || !newPresentation || (productId === null && !product?.product_id)}
                        onClick={handleCreate}
                    >
                        {createMutation.isLoading ? "Creando..." : "Crear"}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
};

// ---------- Edit ----------
// @deprecated Use EditProductPresentationManagerSheet instead
const EditProductPresentation = () => {
    const { value, onChange, disabled, productId } = useProductPresentationSelectorContext();
    const queryClient = useQueryClient();
    const [open, setOpen] = useState(false);

    const [formData, setFormData] = useState({
        product_presentation_name: "",
        short_code: null as number | null,
        bulk_quantity_equivalence: null as number | null,
        sell_type: "MINOR" as SellType,
        sell_unit: "BY_UNIT" as SellUnit,
        auto_stock_calc: true,
        sort_order: 0,
    });

    useEffect(() => {
        if (open && value) {
            setFormData({
                product_presentation_name: value.product_presentation_name ?? "",
                short_code: value.short_code ?? null,
                bulk_quantity_equivalence: value.bulk_quantity_equivalence ?? null,
                sell_type: (value as any).sell_type ?? "MINOR",
                sell_unit: value.sell_unit ?? "BY_UNIT",
                auto_stock_calc: (value as any).auto_stock_calc ?? true,
                sort_order: (value as any).sort_order ?? 0,
            });
        }
    }, [open, value]);

    const updateMutation = useMutation({
        mutationFn: async () => {
            if (!value?.product_presentation_id) throw new Error("No presentation selected");
            await updateProductPresentation(value.product_presentation_id, formData);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["product_presentations", productId] });
            onChange({
                ...(value ?? {}),
                ...formData,
                short_code: formData.short_code ?? undefined,
                bulk_quantity_equivalence: formData.bulk_quantity_equivalence ?? undefined,
            });
            setOpen(false);
            toast("Envase actualizado", { icon: "✅" });
        },
        onError: (error: any) => {
            toast(error.message, { icon: "⚠️" });
        },
    });

    return (
        <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
                <Button
                    size="icon"
                    variant="outline"
                    disabled={disabled || !value?.product_presentation_id}
                    className="border border-gray-200 shrink-0"
                >
                    <Pencil className="w-4 h-4" />
                </Button>
            </SheetTrigger>
            <SheetContent side="right" className="sm:max-w-[480px] overflow-y-auto">
                <SheetHeader>
                    <SheetTitle>Editar envase</SheetTitle>
                </SheetHeader>
                <div className="mt-4 flex flex-col gap-4">
                    <div className="flex flex-col gap-2">
                        <Label>Nombre</Label>
                        <Input
                            value={formData.product_presentation_name}
                            onChange={(e) => setFormData(p => ({ ...p, product_presentation_name: e.target.value }))}
                            placeholder="Nombre del envase"
                        />
                    </div>
                    <div className="flex flex-col gap-2">
                        <Label>Código corto</Label>
                        <Input
                            type="number"
                            value={formData.short_code === null ? "" : String(formData.short_code)}
                            onChange={(e) => setFormData(p => ({ ...p, short_code: e.target.value === "" ? null : Number(e.target.value) }))}
                            placeholder="Código corto"
                        />
                    </div>
                    <div className="flex flex-col gap-2">
                        <Label>Tipo de venta</Label>
                        <RadioGroup
                            value={formData.sell_type}
                            onValueChange={(v) => setFormData(p => ({ ...p, sell_type: v as SellType }))}
                        >
                            <div className="flex items-center gap-3">
                                <RadioGroupItem value="MINOR" id="e-r1" />
                                <Label htmlFor="e-r1">Minorista</Label>
                            </div>
                            <div className="flex items-center gap-3">
                                <RadioGroupItem value="MAYOR" id="e-r2" />
                                <Label htmlFor="e-r2">Mayorista</Label>
                            </div>
                        </RadioGroup>
                    </div>
                    <div className="flex flex-col gap-2">
                        <Label>Unidad de venta</Label>
                        <RadioGroup
                            value={formData.sell_unit}
                            onValueChange={(v) => setFormData(p => ({ ...p, sell_unit: v as SellUnit }))}
                        >
                            <div className="flex items-center gap-3">
                                <RadioGroupItem value="BY_UNIT" id="e-u1" />
                                <Label htmlFor="e-u1">Por unidad</Label>
                            </div>
                            <div className="flex items-center gap-3">
                                <RadioGroupItem value="BY_WEIGHT" id="e-u2" />
                                <Label htmlFor="e-u2">Por peso</Label>
                            </div>
                        </RadioGroup>
                    </div>
                    <div className="flex flex-col gap-2">
                        <Label>Cálculo de stock</Label>
                        <RadioGroup
                            value={formData.auto_stock_calc ? "true" : "false"}
                            onValueChange={(v) => setFormData(p => ({ ...p, auto_stock_calc: v === "true" }))}
                        >
                            <div className="flex items-center gap-3">
                                <RadioGroupItem value="true" id="e-asc1" />
                                <Label htmlFor="e-asc1">Automático (stock base ÷ conformación del envase)</Label>
                            </div>
                            <div className="flex items-center gap-3">
                                <RadioGroupItem value="false" id="e-asc2" />
                                <Label htmlFor="e-asc2">Explícito (fracción con costo)</Label>
                            </div>
                        </RadioGroup>
                    </div>
                    <div className="flex flex-col gap-2">
                        <Label>Conformación del envase</Label>
                        <Input
                            type="number"
                            value={formData.bulk_quantity_equivalence === null ? "" : String(formData.bulk_quantity_equivalence)}
                            onChange={(e) => setFormData(p => ({ ...p, bulk_quantity_equivalence: e.target.value === "" ? null : Number(e.target.value) }))}
                            placeholder="Unidad/Kg por envase"
                        />
                    </div>
                </div>
                <SheetFooter className="mt-6">
                    <SheetClose asChild>
                        <Button variant="outline" disabled={updateMutation.isLoading}>Cancelar</Button>
                    </SheetClose>
                    <Button
                        onClick={() => updateMutation.mutate()}
                        disabled={updateMutation.isLoading || !formData.product_presentation_name}
                    >
                        {updateMutation.isLoading ? "Guardando..." : "Guardar cambios"}
                    </Button>
                </SheetFooter>
            </SheetContent>
        </Sheet>
    );
};

// ---------- Compound export ----------
export {
    CreateProductPresentation,
    EditProductPresentation,
    ProductPresentationSelectorRoot,
    SelectProductPresentation,
    CancelProductPresentationSelection,
};
