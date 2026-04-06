import { useEffect, useRef, useState } from "react";
import { Pencil } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { checkIfShortCodeIsAvailable, updateProduct } from "@/service/products";
import { useInvalidateStockQueries } from "@/hooks/useInvalidateStockQueries";

type ShortCodeStatus = "idle" | "loading" | "available" | "unavailable" | "error";

type ConflictingProduct = { product_id: number; product_name: string };

type Props = {
    productId: number;
    currentShortCode: number | null;
};

export const ProductShortCodeQuickEdit = ({ productId, currentShortCode }: Props) => {
    const invalidateStock = useInvalidateStockQueries();
    const [open, setOpen] = useState(false);
    const [inputValue, setInputValue] = useState<string>("");
    const [status, setStatus] = useState<ShortCodeStatus>("idle");
    const [conflictingProduct, setConflictingProduct] = useState<ConflictingProduct | null>(null);
    const [saving, setSaving] = useState(false);
    const requestIdRef = useRef(0);

    // Reset state when popover opens
    useEffect(() => {
        if (open) {
            setInputValue(currentShortCode != null ? String(currentShortCode) : "");
            setStatus("idle");
            setConflictingProduct(null);
        }
    }, [open, currentShortCode]);

    // Debounced validation
    useEffect(() => {
        const numValue = Number(inputValue);

        if (inputValue === "" || isNaN(numValue)) {
            requestIdRef.current++;
            setStatus("idle");
            setConflictingProduct(null);
            return;
        }

        // No cambió
        if (numValue === currentShortCode) {
            requestIdRef.current++;
            setStatus("idle");
            setConflictingProduct(null);
            return;
        }

        setStatus("loading");
        setConflictingProduct(null);

        const currentRequestId = ++requestIdRef.current;

        const timer = setTimeout(async () => {
            try {
                const { isAvailable, products } = await checkIfShortCodeIsAvailable(numValue, productId);

                if (currentRequestId !== requestIdRef.current) return;

                if (isAvailable) {
                    setStatus("available");
                    setConflictingProduct(null);
                } else {
                    setStatus("unavailable");
                    setConflictingProduct(products[0] ?? null);
                }
            } catch {
                if (currentRequestId !== requestIdRef.current) return;
                setStatus("error");
            }
        }, 500);

        return () => clearTimeout(timer);
    }, [inputValue, productId, currentShortCode]);

    const handleSave = async (replace: boolean) => {
        const numValue = Number(inputValue);
        if (!inputValue || isNaN(numValue)) return;

        setSaving(true);
        try {
            if (replace && conflictingProduct) {
                await updateProduct(conflictingProduct.product_id, { short_code: null });
            }
            await updateProduct(productId, { short_code: numValue });

            invalidateStock();

            toast.success("Código corto actualizado correctamente");
            setOpen(false);
        } catch {
            toast.error("Error al actualizar el código corto");
        } finally {
            setSaving(false);
        }
    };

    const numValue = Number(inputValue);
    const hasChanged = inputValue !== "" && !isNaN(numValue) && numValue !== currentShortCode;

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
                <button
                    className="flex items-center gap-1 group cursor-pointer"
                    title="Editar código corto"
                >
                    <span className="text-xs text-muted-foreground">Cód:</span>
                    <span className="text-xs font-mono bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300 px-1.5 py-0.5 rounded">
                        {currentShortCode ?? "--"}
                    </span>
                    <Pencil className="h-3 w-3 text-blue-400 opacity-0 group-hover:opacity-80 transition-opacity" />
                </button>
            </PopoverTrigger>

            <PopoverContent className="w-72 p-4" align="start">
                <div className="flex flex-col gap-3">
                    <p className="text-sm font-medium">Editar código corto</p>

                    <Input
                        type="number"
                        placeholder="Código corto"
                        value={inputValue}
                        onChange={(e) => setInputValue(e.target.value)}
                        autoFocus
                    />

                    {/* Feedback de validación */}
                    <div className="min-h-8 text-sm">
                        {status === "loading" && (
                            <div className="flex items-center gap-2 text-muted-foreground">
                                <span className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-muted-foreground border-t-transparent" />
                                Verificando...
                            </div>
                        )}

                        {status === "available" && (
                            <p className="text-green-600">✓ Código disponible</p>
                        )}

                        {status === "unavailable" && conflictingProduct && (
                            <p className="text-amber-600">
                                Usado por <span className="font-medium">{conflictingProduct.product_name}</span>.
                                Al reemplazar, ese producto quedará sin código corto.
                            </p>
                        )}

                        {status === "error" && (
                            <p className="text-red-600">Error al verificar el código</p>
                        )}
                    </div>

                    {/* Botones de acción */}
                    <div className="flex justify-end gap-2">
                        <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>
                            Cancelar
                        </Button>

                        {status === "available" && hasChanged && (
                            <Button size="sm" disabled={saving} onClick={() => handleSave(false)}>
                                {saving ? "Guardando..." : "Aceptar"}
                            </Button>
                        )}

                        {status === "unavailable" && hasChanged && (
                            <Button size="sm" variant="destructive" disabled={saving} onClick={() => handleSave(true)}>
                                {saving ? "Guardando..." : "Reemplazar"}
                            </Button>
                        )}
                    </div>
                </div>
            </PopoverContent>
        </Popover>
    );
};
