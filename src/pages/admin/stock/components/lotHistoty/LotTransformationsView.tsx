import {
    getTransformationDetailItems,
    type LotTransformationRow,
    type TransformationDetailItem,
} from "@/service/lotHistory";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Loader2 } from "lucide-react";

// ── Types ─────────────────────────────────────────────────────────────────────

type TransformationGroup = {
    transformation_id: number;
    transformation_date: string;
    transformation_cost: number | null;
    notes: string | null;
    /** true = our lot was consumed, false = our lot was produced */
    thisLotIsOrigin: boolean;
};

// ── Helpers ───────────────────────────────────────────────────────────────────

const fmtDate = (iso: string) => {
    const d = new Date(iso);
    const weekday = d.toLocaleDateString("es-AR", { weekday: "short" });
    const date = d.toLocaleDateString("es-AR", { day: "2-digit", month: "short", year: "numeric" });
    return `${weekday}. ${date}`;
};

const fmtQty = (item: TransformationDetailItem) => {
    const qty = item.quantity ?? item.quantity_in_base_units ?? 0;
    return qty;
};

// ── Item row ──────────────────────────────────────────────────────────────────

const ItemRow = ({ item, highlight }: { item: TransformationDetailItem; highlight: boolean }) => (
    <div className={`flex items-center justify-between gap-3 py-1.5 px-3 rounded-md text-xs ${highlight ? "bg-muted/60 font-medium" : ""}`}>
        <div className="flex items-center gap-2 min-w-0">
            <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${item.is_origin ? "bg-orange-400" : "bg-blue-400"}`} />
            <span className="truncate text-card-foreground">
                {item.product_name ?? "—"}
                {item.product_presentation_name && (
                    <span className="text-muted-foreground ml-1">· {item.product_presentation_name}</span>
                )}
            </span>
        </div>
        <span className="tabular-nums whitespace-nowrap text-card-foreground">
            {fmtQty(item)} <span className="text-muted-foreground">u.b.</span>
        </span>
    </div>
);

// ── Main component ────────────────────────────────────────────────────────────

type Props = {
    lotId: number;
    transformations: Partial<LotTransformationRow>[];
    loadingTransformations: boolean;
};

export const LotTransformationsView = ({ lotId, transformations, loadingTransformations }: Props) => {
    // Unique transformation_ids from the already-fetched transformations
    const transformationIds = [
        ...new Set(
            transformations
                .map((t) => t.transformation_id)
                .filter((id): id is number => id != null)
        ),
    ];

    const { data: detailItems = [], isLoading: loadingDetails } = useQuery({
        queryKey: ["transformation-detail-items", transformationIds],
        queryFn: () => getTransformationDetailItems(transformationIds),
        enabled: transformationIds.length > 0,
    });

    const loading = loadingTransformations || loadingDetails;

    // Group the base transformations (one row per unique transformation_id for this lot)
    const groups: TransformationGroup[] = transformations
        .filter((t): t is LotTransformationRow =>
            t.transformation_id != null && t.transformation_date != null
        )
        // deduplicate by transformation_id (RPC may return multiple rows per transformation)
        .reduce<LotTransformationRow[]>((acc, t) => {
            if (!acc.find((x) => x.transformation_id === t.transformation_id)) acc.push(t);
            return acc;
        }, [])
        .map((t) => ({
            transformation_id: t.transformation_id,
            transformation_date: t.transformation_date,
            transformation_cost: t.transformation_cost,
            notes: t.notes,
            thisLotIsOrigin: t.is_origin,
        }))
        .sort((a, b) => new Date(b.transformation_date).getTime() - new Date(a.transformation_date).getTime());

    // Index detail items by transformation_id
    const itemsByTransformation = detailItems.reduce<Record<number, TransformationDetailItem[]>>(
        (acc, item) => {
            if (!acc[item.transformation_id]) acc[item.transformation_id] = [];
            acc[item.transformation_id].push(item);
            return acc;
        },
        {}
    );

    return (
        <div className="px-6 py-4 border-b shrink-0">
            <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-medium mb-3">
                Transformaciones
            </p>

            {loading ? (
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Cargando transformaciones...
                </div>
            ) : groups.length === 0 ? (
                <p className="text-xs text-muted-foreground">Sin transformaciones registradas.</p>
            ) : (
                <div className="space-y-3">
                    {groups.map((group) => {
                        const items = itemsByTransformation[group.transformation_id] ?? [];
                        const origins = items.filter((i) => i.is_origin);
                        const results = items.filter((i) => !i.is_origin);

                        return (
                            <div
                                key={group.transformation_id}
                                className="rounded-lg border bg-card text-sm overflow-hidden"
                            >
                                {/* Card header */}
                                <div className="flex items-center justify-between gap-2 px-3 py-2 border-b bg-muted/30">
                                    <div className="flex items-center gap-2">
                                        <span className="text-xs font-semibold text-card-foreground">
                                            Transf. #{group.transformation_id}
                                        </span>
                                        {group.thisLotIsOrigin ? (
                                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-orange-100 text-orange-700 font-medium">
                                                Este lote fue consumido
                                            </span>
                                        ) : (
                                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-100 text-blue-700 font-medium">
                                                Este lote fue producido
                                            </span>
                                        )}
                                    </div>
                                    <span className="text-[10px] text-muted-foreground">
                                        {fmtDate(group.transformation_date)}
                                    </span>
                                </div>

                                {/* Items: origins → results */}
                                <div className="px-2 py-2 flex gap-2 items-start">
                                    {/* Origins */}
                                    <div className="flex-1 space-y-0.5">
                                        <p className="text-[10px] uppercase tracking-widest text-muted-foreground px-3 mb-1">
                                            Consumido
                                        </p>
                                        {origins.map((item) => (
                                            <ItemRow
                                                key={item.transformation_item_id}
                                                item={item}
                                                highlight={!group.thisLotIsOrigin ? false : item.lot_id === lotId}
                                            />
                                        ))}
                                    </div>

                                    <ArrowRight className="h-4 w-4 text-muted-foreground shrink-0 mt-5" />

                                    {/* Results */}
                                    <div className="flex-1 space-y-0.5">
                                        <p className="text-[10px] uppercase tracking-widest text-muted-foreground px-3 mb-1">
                                            Producido
                                        </p>
                                        {results.map((item) => (
                                            <ItemRow
                                                key={item.transformation_item_id}
                                                item={item}
                                                highlight={group.thisLotIsOrigin ? false : item.lot_id === lotId}
                                            />
                                        ))}
                                    </div>
                                </div>

                                {/* Notes */}
                                {group.notes && (
                                    <div className="px-3 pb-2 text-[11px] text-muted-foreground italic">
                                        {group.notes}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
};
