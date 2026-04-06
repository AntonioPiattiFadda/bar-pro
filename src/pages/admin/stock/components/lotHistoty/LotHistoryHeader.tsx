import type { LotSaleRow, LotWasteRow } from "@/service/lotHistory";
import type { LotStockWithLocation } from "@/service/stock";
import { formatCurrency } from "@/utils/prices";
import type { LocationColor } from "@/types/locationColors";
import type { Lot } from "@/types/lots";
import { Loader2, Store, Warehouse } from "lucide-react";

type Props = {
    lot: Lot | null | undefined;
    loadingLot: boolean;
    stocks: LotStockWithLocation[];
    loadingStocks: boolean;
    locationColors: LocationColor[];
    sales: LotSaleRow[];
    loadingSales: boolean;
    wastes: LotWasteRow[];
    loadingWastes: boolean;
};

const LotHistoryHeader = ({
    lot, loadingLot,
    stocks, loadingStocks,
    locationColors,
    sales, loadingSales,
    wastes, loadingWastes,
}: Props) => {

    const resolveColor = (colorId: number | null): string | null => {
        if (!colorId) return null;
        return locationColors.find((c) => c.location_color_id === colorId)?.location_color ?? null;
    };

    // ── Stock ──────────────────────────────────────────────────────────────
    const initial = lot?.initial_stock_quantity ?? null;
    const totalCurrent = stocks.reduce((acc, s) => acc + (s.quantity ?? 0), 0);
    const pctRemaining = initial ? Math.min(100, Math.round((totalCurrent / initial) * 100)) : null;

    // ── Rentabilidad ───────────────────────────────────────────────────────
    const costPerUnit = lot?.final_cost_per_unit ?? null;
    const loadingProfitability = loadingLot || loadingSales || loadingWastes;

    const totalRevenue = sales.reduce((acc, s) => acc + (s.total ?? 0), 0);
    const costOfSales = costPerUnit !== null
        ? sales.reduce((acc, s) => acc + costPerUnit * (s.qty_in_base_units ?? 0), 0)
        : null;
    const costOfWastes = costPerUnit !== null
        ? wastes.reduce((acc, w) => acc + costPerUnit * (w.qty_in_base_units ?? 0), 0)
        : null;
    const totalCost = costOfSales !== null && costOfWastes !== null ? costOfSales + costOfWastes : null;
    const grossProfit = totalCost !== null ? totalRevenue - totalCost : null;
    const marginPct = grossProfit !== null && totalRevenue > 0
        ? Math.round((grossProfit / totalRevenue) * 100)
        : null;
    const profitColor = grossProfit === null
        ? "text-muted-foreground"
        : grossProfit >= 0 ? "text-emerald-600" : "text-red-500";

    return (
        <div className="px-6 py-4 border-b shrink-0 space-y-3">

            {/* ── Barra superior: stock inicial + restante + progreso ── */}
            <div className="flex items-end gap-6">
                <div className="space-y-0.5">
                    <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-medium">
                        Stock inicial
                    </p>
                    {loadingLot ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />
                    ) : (
                        <p className="text-2xl font-bold tabular-nums leading-none">
                            {initial ?? "—"}
                            <span className="text-sm font-normal text-muted-foreground ml-1">u.b.</span>
                        </p>
                    )}
                </div>

                <div className="space-y-0.5">
                    <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-medium">
                        En depósito ahora
                    </p>
                    {loadingStocks ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />
                    ) : (
                        <p className="text-2xl font-bold tabular-nums leading-none">
                            {totalCurrent}
                            <span className="text-sm font-normal text-muted-foreground ml-1">u.b.</span>
                        </p>
                    )}
                </div>

                {pctRemaining !== null && !loadingLot && !loadingStocks && (
                    <div className="flex-1 flex flex-col gap-1.5 pb-0.5">
                        <div className="flex justify-between text-[10px] text-muted-foreground">
                            <span>Consumido</span>
                            <span className="font-semibold text-foreground">{pctRemaining}% restante</span>
                        </div>
                        <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                            <div
                                className="h-full rounded-full transition-all duration-500"
                                style={{
                                    width: `${pctRemaining}%`,
                                    background: pctRemaining > 60
                                        ? "hsl(var(--primary))"
                                        : pctRemaining > 25
                                            ? "#f59e0b"
                                            : "#ef4444",
                                }}
                            />
                        </div>
                    </div>
                )}
            </div>

            {/* ── Dos columnas: ubicaciones | rentabilidad ─────────────── */}
            <div className="grid grid-cols-2 gap-4 pt-1">

                {/* Izquierda: stock por location */}
                <div className="space-y-1.5">
                    <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-medium">
                        Ubicaciones
                    </p>
                    {loadingStocks ? (
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <Loader2 className="h-3 w-3 animate-spin" />
                            Cargando...
                        </div>
                    ) : stocks.length > 0 ? (
                        <div className="flex flex-col gap-1.5">
                            {stocks.map((s) => {
                                const color = resolveColor(s.location_color_id);
                                const isStore = s.location_type === "STORE";
                                const Icon = isStore ? Store : Warehouse;
                                return (
                                    <div
                                        key={s.stock_id}
                                        className="flex items-center gap-2.5 rounded-lg border bg-card px-3 py-2 text-sm"
                                        style={color ? { borderLeftWidth: 3, borderLeftColor: color } : undefined}
                                    >
                                        <Icon
                                            className="h-3.5 w-3.5 shrink-0"
                                            style={{ color: color ?? "currentColor", opacity: color ? 1 : 0.4 }}
                                        />
                                        <span className="font-medium text-card-foreground leading-none truncate">
                                            {s.location_name ?? <span className="italic text-muted-foreground">Sin ubicación</span>}
                                        </span>
                                        <span className="tabular-nums font-semibold leading-none ml-auto">
                                            {s.quantity}
                                        </span>
                                        <span className="text-[10px] text-muted-foreground leading-none -ml-1">u.b.</span>
                                    </div>
                                );
                            })}
                        </div>
                    ) : (
                        <p className="text-xs text-muted-foreground">Sin stock asignado.</p>
                    )}
                </div>

                {/* Derecha: rentabilidad */}
                <div className="space-y-1.5">
                    <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-medium">
                        Rentabilidad parcial
                    </p>
                    {loadingProfitability ? (
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <Loader2 className="h-3 w-3 animate-spin" />
                            Calculando...
                        </div>
                    ) : costPerUnit === null ? (
                        <p className="text-xs text-muted-foreground italic">Sin costo registrado.</p>
                    ) : (
                        <div className="rounded-lg border bg-card px-3 py-2.5 space-y-2">
                            <div className="flex justify-between items-baseline text-sm">
                                <span className="text-muted-foreground text-xs">Ingresos</span>
                                <span className="font-semibold tabular-nums">{formatCurrency(totalRevenue)}</span>
                            </div>
                            <div className="flex justify-between items-baseline text-sm">
                                <span className="text-muted-foreground text-xs">Costo vendido</span>
                                <span className="tabular-nums text-muted-foreground">{formatCurrency(costOfSales ?? 0)}</span>
                            </div>
                            <div className="flex justify-between items-baseline text-sm">
                                <span className="text-muted-foreground text-xs">Costo mermas</span>
                                <span className="tabular-nums text-red-400">{formatCurrency(costOfWastes ?? 0)}</span>
                            </div>
                            <div className="h-px bg-border" />
                            <div className="flex justify-between items-baseline">
                                <span className="text-xs font-medium">Ganancia bruta</span>
                                <span className={`font-bold tabular-nums ${profitColor}`}>
                                    {grossProfit !== null ? formatCurrency(grossProfit) : "—"}
                                    {marginPct !== null && (
                                        <span className="text-xs font-normal ml-1.5 opacity-70">
                                            {marginPct}%
                                        </span>
                                    )}
                                </span>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default LotHistoryHeader;
