import { Button } from "@/components/ui/button";
import { DeletePresentationConfirmDialog } from "./DeletePresentationConfirmDialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { checkIfPresentationShortCodeIsAvailable } from "@/service/productPresentations";
import { ChevronDown, ChevronUp, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { PresentationFormData } from "./types";

type ShortCodeStatus = "idle" | "loading" | "available" | "unavailable" | "error";

interface PresentationFormCardProps {
  index: number;
  data: PresentationFormData;
  onChange: (index: number, updated: PresentationFormData) => void;
  onRemove: (index: number) => void;
  onMoveUp: (index: number) => void;
  onMoveDown: (index: number) => void;
  onShortCodeConflict: (index: number, hasConflict: boolean) => void;
  canMoveUp: boolean;
  canMoveDown: boolean;
  canRemove: boolean;
  disabled?: boolean;
}

export function PresentationFormCard({
  index,
  data,
  onChange,
  onRemove,
  onMoveUp,
  onMoveDown,
  onShortCodeConflict,
  canMoveUp,
  canMoveDown,
  canRemove,
  disabled = false,
}: PresentationFormCardProps) {
  const id = `pp-${index}`;
  const set = (patch: Partial<PresentationFormData>) =>
    onChange(index, { ...data, ...patch });

  const [confirmDelete, setConfirmDelete] = useState(false);

  // ── short code availability check ─────────────────────────────────────────
  const [scStatus, setScStatus] = useState<ShortCodeStatus>("idle");
  const [conflictingName, setConflictingName] = useState<string | null>(null);
  const [conflictingProductName, setConflictingProductName] = useState<string | null>(null);
  const requestIdRef = useRef(0);

  useEffect(() => {
    const numValue = Number(data.short_code);

    if (data.short_code === null || isNaN(numValue)) {
      requestIdRef.current++;
      setScStatus("idle");
      setConflictingName(null);
      setConflictingProductName(null);
      onShortCodeConflict(index, false);
      return;
    }

    setScStatus("loading");
    setConflictingName(null);

    const currentRequestId = ++requestIdRef.current;

    const timer = setTimeout(async () => {
      try {
        const { isAvailable, presentations } =
          await checkIfPresentationShortCodeIsAvailable(
            numValue,
            data.product_presentation_id ?? undefined
          );

        if (currentRequestId !== requestIdRef.current) return;

        if (isAvailable) {
          setScStatus("available");
          setConflictingName(null);
          setConflictingProductName(null);
          onShortCodeConflict(index, false);
        } else {
          setScStatus("unavailable");
          setConflictingName(presentations[0]?.product_presentation_name ?? null);
          setConflictingProductName(presentations[0]?.products?.product_name ?? null);
          onShortCodeConflict(index, true);
        }
      } catch {
        if (currentRequestId !== requestIdRef.current) return;
        setScStatus("error");
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [data.short_code, data.product_presentation_id]);

  return (
    <div className={`border-2 rounded-lg p-4 flex flex-col gap-3 ${data.auto_stock_calc ? "border-blue-300 bg-blue-50/40" : "border-orange-300 bg-orange-50/40"}`}>

      {/* Header */}
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-muted-foreground">
          Envase {index + 1}
          {data.product_presentation_id ? ` (existente)` : ""}
        </span>
        <div className="flex items-center gap-1">
          <Button type="button" variant="ghost" size="icon" disabled={disabled || !canMoveUp}
            onClick={() => onMoveUp(index)} className="h-7 w-7">
            <ChevronUp className="w-4 h-4" />
          </Button>
          <Button type="button" variant="ghost" size="icon" disabled={disabled || !canMoveDown}
            onClick={() => onMoveDown(index)} className="h-7 w-7">
            <ChevronDown className="w-4 h-4" />
          </Button>
          {canRemove && (
            <>
              <Button type="button" variant="ghost" size="icon" disabled={disabled}
                onClick={() => setConfirmDelete(true)}
                className="text-destructive hover:text-destructive h-7 w-7">
                <Trash2 className="w-4 h-4" />
              </Button>
              <DeletePresentationConfirmDialog
                open={confirmDelete}
                onConfirm={() => { setConfirmDelete(false); onRemove(index); }}
                onCancel={() => setConfirmDelete(false)}
              />
            </>
          )}
        </div>
      </div>

      {/* 3 columnas */}
      <div className="grid grid-cols-3 gap-3">

        {/* Col 1: nombre + código corto */}
        <div className="flex flex-col gap-2">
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
          <div className="flex flex-col gap-1">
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
            <div className="min-h-4 text-xs">
              {scStatus === "loading" && (
                <span className="text-muted-foreground flex items-center gap-1">
                  <span className="inline-block h-2.5 w-2.5 animate-spin rounded-full border-2 border-muted-foreground border-t-transparent" />
                  Verificando...
                </span>
              )}
              {scStatus === "available" && (
                <span className="text-green-600">✓ Código disponible</span>
              )}
              {scStatus === "unavailable" && conflictingName && (
                <span className="text-amber-600">
                  Usado por: <span className="font-medium">{conflictingProductName ? `${conflictingProductName} — ` : ""}{conflictingName}</span>
                </span>
              )}
              {scStatus === "error" && (
                <span className="text-red-600">Error al verificar</span>
              )}
            </div>
          </div>
        </div>

        {/* Col 2: conformación + cálculo de stock */}
        <div className="flex flex-col gap-2">
          <div className="flex flex-col gap-1">
            <Label htmlFor={`${id}-bulk`}>Conformación</Label>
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
          <div className="flex flex-col gap-1">
            <Label>Cálculo de stock</Label>
            <RadioGroup
              value={data.auto_stock_calc ? "true" : "false"}
              onValueChange={(v) => set({ auto_stock_calc: v === "true" })}
              disabled={disabled}
            >
              <div className="flex items-center gap-2">
                <RadioGroupItem value="true" id={`${id}-auto`} />
                <Label htmlFor={`${id}-auto`} className="font-normal text-xs">Automático</Label>
              </div>
              <div className="flex items-center gap-2">
                <RadioGroupItem value="false" id={`${id}-manual`} />
                <Label htmlFor={`${id}-manual`} className="font-normal text-xs">Explícito</Label>
              </div>
            </RadioGroup>
          </div>
        </div>

        {/* Col 3: tipo de venta + unidad de venta */}
        <div className="flex flex-col gap-2">
          <div className="flex flex-col gap-1">
            <Label>Tipo de venta</Label>
            <RadioGroup
              value={data.sell_type}
              onValueChange={(v) => set({ sell_type: v as PresentationFormData["sell_type"] })}
              disabled={disabled}
            >
              <div className="flex items-center gap-2">
                <RadioGroupItem value="MINOR" id={`${id}-minor`} />
                <Label htmlFor={`${id}-minor`} className="font-normal text-xs">Minorista</Label>
              </div>
              <div className="flex items-center gap-2">
                <RadioGroupItem value="MAYOR" id={`${id}-mayor`} />
                <Label htmlFor={`${id}-mayor`} className="font-normal text-xs">Mayorista</Label>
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
                <Label htmlFor={`${id}-unit`} className="font-normal text-xs">Por unidad</Label>
              </div>
              <div className="flex items-center gap-2">
                <RadioGroupItem value="BY_WEIGHT" id={`${id}-weight`} />
                <Label htmlFor={`${id}-weight`} className="font-normal text-xs">Por peso</Label>
              </div>
            </RadioGroup>
          </div>
        </div>

      </div>
    </div>
  );
}
