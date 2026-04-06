import type { LotSaleRow, LotTransformationRow, LotWasteRow } from "@/service/lotHistory";
import { CHART_SALES, CHART_TRANSFORM, CHART_WASTE } from "@/utils/chartColors";
import { Loader2 } from "lucide-react";
import {
    Area,
    AreaChart,
    CartesianGrid,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from "recharts";

// ── Colors ────────────────────────────────────────────────────────────────────

const SALES_COLOR = CHART_SALES;
const WASTE_COLOR = CHART_WASTE;
const TRANSFORM_COLOR = CHART_TRANSFORM;

// ── Data processing ───────────────────────────────────────────────────────────

type DayBucket = {
    label: string;
    sales: number;
    wastes: number;
    transformations: number;
};

const toDay = (isoString: string) => isoString.slice(0, 10);

const buildDailyData = (
    sales: LotSaleRow[],
    wastes: LotWasteRow[],
    transformations: Partial<LotTransformationRow>[],
): DayBucket[] => {
    const map = new Map<string, Omit<DayBucket, "label">>();

    const bucket = (iso: string) => {
        if (!map.has(iso)) map.set(iso, { sales: 0, wastes: 0, transformations: 0 });
        return map.get(iso)!;
    };

    for (const s of sales) bucket(toDay(s.created_at)).sales += s.qty_in_base_units ?? s.quantity ?? 0;
    for (const w of wastes) bucket(toDay(w.created_at)).wastes += w.qty_in_base_units ?? w.quantity ?? 0;
    // count unique transformation_ids per day (is_origin = 1 row per transformation)
    for (const t of transformations) {
        if (!t.transformation_date || !t.is_origin) continue;
        bucket(toDay(t.transformation_date)).transformations += 1;
    }

    return Array.from(map.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([iso, data]) => {
            const [, month, day] = iso.split("-");
            return { label: `${day}/${month}`, ...data };
        });
};

// ── Legend ────────────────────────────────────────────────────────────────────

const CustomLegend = () => (
    <div className="flex items-center gap-5 px-1 pb-2">
        {[
            { color: SALES_COLOR, label: "Ventas (u.b.)" },
            { color: WASTE_COLOR, label: "Mermas (u.b.)" },
            { color: TRANSFORM_COLOR, label: "Transf." },
        ].map(({ color, label }) => (
            <div key={label} className="flex items-center gap-1.5">
                <div className="w-5 h-0.5 rounded" style={{ backgroundColor: color }} />
                <span className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                    {label}
                </span>
            </div>
        ))}
    </div>
);

// ── Tooltip ───────────────────────────────────────────────────────────────────

const CustomTooltip = ({ active, payload, label }: {
    active?: boolean;
    payload?: { name: string; value: number; color: string }[];
    label?: string;
}) => {
    if (!active || !payload?.length) return null;
    return (
        <div className="bg-white border border-gray-100 rounded-xl shadow-lg px-4 py-3 space-y-1.5 min-w-[150px]">
            <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400">{label}</p>
            {payload.map((p) => (
                <div key={p.name} className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-1.5">
                        <div className="w-2 h-2 rounded-full" style={{ backgroundColor: p.color }} />
                        <span className="text-[11px] text-gray-500">{p.name}</span>
                    </div>
                    <span className="text-sm font-bold text-gray-900 tabular-nums">{p.value}</span>
                </div>
            ))}
        </div>
    );
};

// ── Component ─────────────────────────────────────────────────────────────────

type Props = {
    sales: LotSaleRow[];
    loadingSales: boolean;
    wastes: LotWasteRow[];
    loadingWastes: boolean;
    transformations: Partial<LotTransformationRow>[];
    loadingTransformations: boolean;
};

export const LotDailyChart = ({
    sales, loadingSales,
    wastes, loadingWastes,
    transformations, loadingTransformations,
}: Props) => {
    const loading = loadingSales || loadingWastes || loadingTransformations;
    const data = buildDailyData(sales, wastes, transformations);

    return (
        <div className="px-6 py-4 border-b shrink-0">
            <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-medium mb-3">
                Actividad por día
            </p>

            {loading ? (
                <div className="flex items-center gap-2 text-xs text-muted-foreground h-[160px]">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Cargando datos...
                </div>
            ) : data.length === 0 ? (
                <p className="text-xs text-muted-foreground h-[160px] flex items-center">
                    Sin actividad registrada.
                </p>
            ) : (
                <div>
                    <CustomLegend />
                    <ResponsiveContainer width="100%" height={160}>
                        <AreaChart data={data} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                            <defs>
                                <linearGradient id="lhSalesGradient" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="0%" stopColor={SALES_COLOR} stopOpacity={0.12} />
                                    <stop offset="100%" stopColor={SALES_COLOR} stopOpacity={0} />
                                </linearGradient>
                                <linearGradient id="lhWasteGradient" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="0%" stopColor={WASTE_COLOR} stopOpacity={0.10} />
                                    <stop offset="100%" stopColor={WASTE_COLOR} stopOpacity={0} />
                                </linearGradient>
                                <linearGradient id="lhTransformGradient" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="0%" stopColor={TRANSFORM_COLOR} stopOpacity={0.10} />
                                    <stop offset="100%" stopColor={TRANSFORM_COLOR} stopOpacity={0} />
                                </linearGradient>
                            </defs>

                            <CartesianGrid vertical={false} stroke="#f1f5f9" strokeWidth={1} />
                            <XAxis
                                dataKey="label"
                                tickLine={false}
                                axisLine={false}
                                tick={{ fontSize: 10, fill: "#94a3b8", fontWeight: 600 }}
                                interval={0}
                                minTickGap={20}
                            />
                            <YAxis
                                tickLine={false}
                                axisLine={false}
                                tick={{ fontSize: 10, fill: "#94a3b8", fontWeight: 600 }}
                                width={32}
                                allowDecimals={false}
                            />
                            <Tooltip
                                content={<CustomTooltip />}
                                cursor={{ stroke: "#94a3b8", strokeWidth: 1, strokeDasharray: "4 4", strokeOpacity: 0.4 }}
                            />

                            <Area
                                type="monotone"
                                dataKey="sales"
                                name="Ventas"
                                stroke={SALES_COLOR}
                                strokeWidth={2}
                                fill="url(#lhSalesGradient)"
                                dot={false}
                                activeDot={{ r: 4, fill: SALES_COLOR, strokeWidth: 2, stroke: "#fff" }}
                            />
                            <Area
                                type="monotone"
                                dataKey="wastes"
                                name="Mermas"
                                stroke={WASTE_COLOR}
                                strokeWidth={2}
                                fill="url(#lhWasteGradient)"
                                dot={false}
                                activeDot={{ r: 4, fill: WASTE_COLOR, strokeWidth: 2, stroke: "#fff" }}
                            />
                            <Area
                                type="monotone"
                                dataKey="transformations"
                                name="Transf."
                                stroke={TRANSFORM_COLOR}
                                strokeWidth={2}
                                fill="url(#lhTransformGradient)"
                                dot={false}
                                activeDot={{ r: 4, fill: TRANSFORM_COLOR, strokeWidth: 2, stroke: "#fff" }}
                            />
                        </AreaChart>
                    </ResponsiveContainer>
                </div>
            )}
        </div>
    );
};
