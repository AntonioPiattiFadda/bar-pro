import { Spinner } from '@/components/ui/spinner';
import { getProductCountByCategory } from '@/service/products';
import { useQuery } from '@tanstack/react-query';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';

const CustomTooltip = ({ active, payload }: { active?: boolean; payload?: { name: string; value: number; payload: { color: string } }[] }) => {
  if (!active || !payload?.length) return null;
  const { name, value, payload: { color } } = payload[0];
  return (
    <div className="bg-white border border-gray-100 rounded-xl shadow-lg px-4 py-3">
      <div className="flex items-center gap-2 mb-1">
        <div className="w-2 h-2 rounded-full" style={{ backgroundColor: color }} />
        <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400">{name}</p>
      </div>
      <p className="text-lg font-bold text-gray-900">{value} <span className="text-sm font-normal text-gray-400">productos</span></p>
    </div>
  );
};

export const CategoriesChart = () => {
  const { data: productsCountByCategory, isLoading, isError } = useQuery({
    queryKey: ["product-count-by-category"],
    queryFn: () => getProductCountByCategory(),
  });

  if (isLoading) {
    return (
      <div className="w-full h-64 flex items-center justify-center">
        <Spinner />
      </div>
    );
  }

  if (isError) {
    return <div className="p-6 text-sm text-red-500">Error al cargar categorías.</div>;
  }

  const total = productsCountByCategory.reduce((acc, e) => acc + e.count, 0);

  return (
    <div className="px-6 pb-6">
      <div className="flex items-center gap-6">
        {/* Ring chart */}
        <div className="shrink-0 relative">
          <ResponsiveContainer width={160} height={160}>
            <PieChart>
              <Pie
                data={productsCountByCategory}
                cx="50%"
                cy="50%"
                innerRadius={52}
                outerRadius={72}
                dataKey="count"
                strokeWidth={0}
                paddingAngle={2}
              >
                {productsCountByCategory.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip />} />
            </PieChart>
          </ResponsiveContainer>
          {/* Center label */}
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
            <p className="text-2xl font-bold text-gray-900 leading-none">{total}</p>
            <p className="text-[9px] font-bold uppercase tracking-widest text-gray-400 mt-0.5">total</p>
          </div>
        </div>

        {/* Legend */}
        <div className="flex-1 space-y-2 min-w-0">
          {productsCountByCategory.map((entry) => {
            const pct = total > 0 ? Math.round((entry.count / total) * 100) : 0;
            return (
              <div key={entry.name} className="flex items-center gap-2.5">
                <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: entry.color }} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-0.5">
                    <p className="text-[11px] font-medium text-gray-600 truncate">{entry.name}</p>
                    <span className="text-[10px] font-semibold text-gray-400 ml-2 shrink-0">{entry.count}</span>
                  </div>
                  <div className="h-1 w-full bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${pct}%`, backgroundColor: entry.color }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
