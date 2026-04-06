import { Spinner } from '@/components/ui/spinner';
import { getDailySalesLast30Days } from '@/service/orders';
import { useQuery } from '@tanstack/react-query';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import { CHART_COST, CHART_MARGIN, CHART_SALES } from '@/utils/chartColors';

const NAVY = CHART_SALES;
const COST_COLOR = CHART_COST;

const CustomTooltip = ({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: { name: string; value: number; color: string }[];
  label?: string;
}) => {
  if (!active || !payload?.length) return null;

  const sales = payload.find((p) => p.name === 'sales');
  const cost = payload.find((p) => p.name === 'cost');
  const margin = sales && cost ? sales.value - cost.value : null;

  return (
    <div className="bg-white border border-gray-100 rounded-xl shadow-lg px-4 py-3 space-y-2 min-w-[160px]">
      <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400">{label}</p>
      {sales && (
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-1.5">
            <div className="w-2 h-2 rounded-full" style={{ backgroundColor: NAVY }} />
            <span className="text-[11px] text-gray-500">Ventas</span>
          </div>
          <span className="text-sm font-bold text-gray-900">
            ${sales.value.toLocaleString('es-AR')}
          </span>
        </div>
      )}
      {cost && (
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-1.5">
            <div className="w-2 h-2 rounded-full" style={{ backgroundColor: COST_COLOR }} />
            <span className="text-[11px] text-gray-500">Costo</span>
          </div>
          <span className="text-sm font-bold text-gray-900">
            ${cost.value.toLocaleString('es-AR')}
          </span>
        </div>
      )}
      {margin !== null && (
        <div className="pt-1.5 border-t border-gray-100 flex items-center justify-between gap-4">
          <div className="flex items-center gap-1.5">
            <div className="w-2 h-2 rounded-full bg-emerald-400" />
            <span className="text-[11px] text-gray-500">Margen</span>
          </div>
          <span className="text-sm font-bold text-emerald-600">
            ${margin.toLocaleString('es-AR')}
          </span>
        </div>
      )}
    </div>
  );
};

const CustomLegend = () => (
  <div className="flex items-center gap-6 px-6 pb-2 pt-1">
    <div className="flex items-center gap-2">
      <div className="w-6 h-0.5 rounded" style={{ backgroundColor: NAVY }} />
      <span className="text-[10px] font-semibold uppercase tracking-widest text-gray-400">Ventas</span>
    </div>
    <div className="flex items-center gap-2">
      <div className="w-6 h-0.5 rounded" style={{ backgroundColor: COST_COLOR }} />
      <span className="text-[10px] font-semibold uppercase tracking-widest text-gray-400">Costo</span>
    </div>
    <div className="flex items-center gap-2">
      <div className="w-4 h-3 rounded-sm bg-emerald-100 border border-emerald-200" />
      <span className="text-[10px] font-semibold uppercase tracking-widest text-gray-400">Margen</span>
    </div>
  </div>
);

const formatYAxis = (value: number) => {
  if (value >= 1000) return `$${(value / 1000).toFixed(0)}k`;
  return `$${value}`;
};

const formatXAxis = (dateStr: string) => {
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('es-AR', { day: '2-digit', month: 'short' });
};

export const SalesChart = () => {
  const { data: sales, isLoading, isError } = useQuery({
    queryKey: ["last-30-days-sales"],
    queryFn: () => getDailySalesLast30Days(),
  });

  if (isLoading) {
    return (
      <div className="w-full h-64 flex items-center justify-center">
        <Spinner />
      </div>
    );
  }

  if (isError) {
    return <div className="p-6 text-sm text-red-500">Error al cargar ventas.</div>;
  }

  if (sales.length === 0) {
    return (
      <div className="flex h-64 w-full items-center justify-center">
        <div className="text-center space-y-1">
          <p className="text-[10px] font-bold uppercase tracking-widest text-gray-300">Sin datos</p>
          <p className="text-sm text-gray-400">No hay ventas en los últimos 30 días</p>
        </div>
      </div>
    );
  }

  const data = sales;

  return (
    <div>
      <CustomLegend />
      <div className="px-2 pb-6 pt-1">
        <ResponsiveContainer width="100%" height={280}>
          <AreaChart data={data} margin={{ top: 8, right: 24, left: 8, bottom: 0 }}>
            <defs>
              <linearGradient id="salesGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={NAVY} stopOpacity={0.08} />
                <stop offset="100%" stopColor={NAVY} stopOpacity={0} />
              </linearGradient>
              <linearGradient id="costGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={COST_COLOR} stopOpacity={0.06} />
                <stop offset="100%" stopColor={COST_COLOR} stopOpacity={0} />
              </linearGradient>
              <linearGradient id="marginGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={CHART_MARGIN} stopOpacity={0.15} />
                <stop offset="100%" stopColor={CHART_MARGIN} stopOpacity={0.03} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="#f1f5f9" strokeWidth={1} />
            <XAxis
              dataKey="date"
              tickFormatter={formatXAxis}
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 10, fill: '#94a3b8', fontWeight: 600 }}
              interval="preserveStartEnd"
              tickCount={6}
            />
            <YAxis
              tickFormatter={formatYAxis}
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 10, fill: '#94a3b8', fontWeight: 600 }}
              width={48}
            />
            <Tooltip
              content={<CustomTooltip />}
              cursor={{ stroke: '#94a3b8', strokeWidth: 1, strokeDasharray: '4 4', strokeOpacity: 0.4 }}
            />
            <Legend content={() => null} />

            {/* Margin area (between cost and sales) */}
            <Area
              dataKey="sales"
              type="monotone"
              stroke={NAVY}
              strokeWidth={2}
              fill="url(#marginGradient)"
              dot={false}
              activeDot={{ r: 4, fill: NAVY, strokeWidth: 2, stroke: '#fff' }}
            />
            <Area
              dataKey="cost"
              type="monotone"
              stroke={COST_COLOR}
              strokeWidth={2}
              fill="url(#costGradient)"
              dot={false}
              activeDot={{ r: 4, fill: COST_COLOR, strokeWidth: 2, stroke: '#fff' }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
