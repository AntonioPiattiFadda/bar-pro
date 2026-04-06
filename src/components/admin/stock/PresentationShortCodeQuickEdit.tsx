import { useEffect, useRef, useState } from "react";
import { Pencil } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
    checkIfPresentationShortCodeIsAvailable,
    patchPresentationShortCode,
} from "@/service/productPresentations";
import { useInvalidateStockQueries } from "@/hooks/useInvalidateStockQueries";

type ShortCodeStatus = "idle" | "loading" | "available" | "unavailable" | "error";

type ConflictingPresentation = {
    product_presentation_id: number;
    product_presentation_name: string;
};

type Props = {
    presentationId: number;
    currentShortCode: number | null;
};

export const PresentationShortCodeQuickEdit = ({ presentationId, currentShortCode }: Props) => {
    const invalidateStock = useInvalidateStockQueries();
    const [open, setOpen] = useState(false);
    const [inputValue, setInputValue] = useState<string>("");
    const [status, setStatus] = useState<ShortCodeStatus>("idle");
    const [conflicting, setConflicting] = useState<ConflictingPresentation | null>(null);
    const [saving, setSaving] = useState(false);
    const requestIdRef = useRef(0);

    useEffect(() => {
        if (open) {
            setInputValue(currentShortCode != null ? String(currentShortCode) : "");
            setStatus("idle");
            setConflicting(null);
        }
    }, [open, currentShortCode]);

    useEffect(() => {
        const numValue = Number(inputValue);

        if (inputValue === "" || isNaN(numValue)) {
            requestIdRef.current++;
            setStatus("idle");
            setConflicting(null);
            return;
        }

        if (numValue === currentShortCode) {
            requestIdRef.current++;
            setStatus("idle");
            setConflicting(null);
            return;
        }

        setStatus("loading");
        setConflicting(null);

        const currentRequestId = ++requestIdRef.current;

        const timer = setTimeout(async () => {
            try {
                const { isAvailable, presentations } = await checkIfPresentationShortCodeIsAvailable(
                    numValue,
                    presentationId
                );

                if (currentRequestId !== requestIdRef.current) return;

                if (isAvailable) {
                    setStatus("available");
                    setConflicting(null);
                } else {
                    setStatus("unavailable");
                    setConflicting(presentations[0] ?? null);
                }
            } catch {
                if (currentRequestId !== requestIdRef.current) return;
                setStatus("error");
            }
        }, 500);

        return () => clearTimeout(timer);
    }, [inputValue, presentationId, currentShortCode]);

    const handleReplace = async () => {
        const numValue = Number(inputValue);
        if (!inputValue || isNaN(numValue)) return;

        setSaving(true);
        try {
            if (conflicting) {
                await patchPresentationShortCode(conflicting.product_presentation_id, null);
            }
            await patchPresentationShortCode(presentationId, numValue);

            invalidateStock();
            toast.success("Código corto del envase actualizado");
            setOpen(false);
        } catch {
            toast.error("Error al actualizar el código corto");
        } finally {
            setSaving(false);
        }
    };

    const handleSwap = async () => {
        const numValue = Number(inputValue);
        if (!inputValue || isNaN(numValue) || !conflicting || currentShortCode == null) return;

        setSaving(true);
        try {
            // 3 pasos para evitar violar el unique constraint durante el intercambio:
            // 1. Liberar el código actual de este envase
            await patchPresentationShortCode(presentationId, null);
            // 2. Asignar el código actual (ya libre) al envase conflictivo
            await patchPresentationShortCode(conflicting.product_presentation_id, currentShortCode);
            // 3. Asignar el nuevo código (ya libre) a este envase
            await patchPresentationShortCode(presentationId, numValue);

            invalidateStock();
            toast.success("Códigos intercambiados entre envases");
            setOpen(false);
        } catch {
            toast.error("Error al intercambiar los códigos");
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
                    title="Editar código corto del envase"
                >
                    <span className="text-xs text-muted-foreground">Cód:</span>
                    <span className="text-xs font-mono bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300 px-1.5 py-0.5 rounded">
                        {currentShortCode ?? "--"}
                    </span>
                    <Pencil className="h-3 w-3 text-blue-400 opacity-0 group-hover:opacity-80 transition-opacity" />
                </button>
            </PopoverTrigger>

            <PopoverContent className="w-fit p-4" align="start">
                <div className="flex flex-col gap-3">
                    <div>
                        <p className="text-sm font-medium">Edición de envase — Código corto</p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                            El código de envase es único  y es el <br />  que se usa para identificar el producto en la venta.
                        </p>
                    </div>

                    <Input
                        type="number"
                        placeholder="Código corto"
                        value={inputValue}
                        onChange={(e) => setInputValue(e.target.value)}
                        autoFocus
                    />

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

                        {status === "unavailable" && conflicting && (
                            <p className="text-amber-600">
                                Usado por el envase <span className="font-medium">{conflicting.product_presentation_name}</span>.
                            </p>
                        )}

                        {status === "error" && (
                            <p className="text-red-600">Error al verificar el código</p>
                        )}
                    </div>

                    <div className="flex justify-end gap-2">
                        <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>
                            Cancelar
                        </Button>

                        {status === "available" && hasChanged && (
                            <Button size="sm" disabled={saving} onClick={handleReplace}>
                                {saving ? "Guardando..." : "Aceptar"}
                            </Button>
                        )}

                        {status === "unavailable" && hasChanged && (
                            <>
                                {currentShortCode != null && (
                                    <Button size="sm" variant="outline" disabled={saving} onClick={handleSwap}>
                                        {saving ? "..." : "Intercambiar"}
                                    </Button>
                                )}
                                <Button size="sm" variant="destructive" disabled={saving} onClick={handleReplace}>
                                    {saving ? "..." : "Reemplazar"}
                                </Button>
                            </>
                        )}
                    </div>
                </div>
            </PopoverContent>
        </Popover>
    );
};
