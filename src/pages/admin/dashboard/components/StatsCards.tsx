import { getCategoriesCount } from '@/service/categories';
import { getDailySalesLast30Days } from '@/service/orders';
import { getProductCount } from '@/service/products';
import { formatCurrency } from '@/utils/prices';
import { useQuery } from '@tanstack/react-query';
import { Package, ShoppingCart, Tag } from 'lucide-react';

const STAT_CONFIGS = [
  {
    title: 'Ventas del mes',
    description: 'Total de ingresos en 30 días',
    accent: '#1e3a8a',
    icon: ShoppingCart,
  },
  {
    title: 'Productos activos',
    description: 'En stock actualmente',
    accent: '#f59e0b',
    icon: Package,
  },
  {
    title: 'Categorías',
    description: 'Rubros con productos',
    accent: '#10b981',
    icon: Tag,
  },
];

const StatCardSkeleton = () => (
  <div className="bg-white rounded-2xl border border-gray-100 p-6 animate-pulse">
    <div className="h-3 w-24 bg-gray-100 rounded mb-4" />
    <div className="h-9 w-32 bg-gray-100 rounded mb-2" />
    <div className="h-2.5 w-20 bg-gray-50 rounded" />
  </div>
);

export const StatsCards = () => {
  const { data: sales, isLoading, isError } = useQuery({
    queryKey: ["last-30-days-sales"],
    queryFn: () => getDailySalesLast30Days(),
  });

  const { data: productsCount, isLoading: isLoadingProducts, isError: isErrorProducts } = useQuery({
    queryKey: ["products-count"],
    queryFn: () => getProductCount(),
  });

  const { data: categoriesCount, isLoading: isLoadingCategories, isError: isErrorCategories } = useQuery({
    queryKey: ["categories-count"],
    queryFn: () => getCategoriesCount(),
  });

  if (isLoading || isLoadingProducts || isLoadingCategories) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <StatCardSkeleton />
        <StatCardSkeleton />
        <StatCardSkeleton />
      </div>
    );
  }

  if (isError || isErrorProducts || isErrorCategories) {
    return <div className="text-sm text-red-500">Error al cargar métricas.</div>;
  }

  const totalMonthSales = sales.reduce((acc, curr) => acc + curr.sales, 0);

  const values = [
    formatCurrency(totalMonthSales),
    productsCount,
    categoriesCount,
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {STAT_CONFIGS.map((stat, index) => {
        const Icon = stat.icon;
        return (
          <div
            key={stat.title}
            className="bg-white rounded-2xl border border-gray-100 p-6 relative overflow-hidden"
            style={{ borderLeft: `3px solid ${stat.accent}` }}
          >
            {/* Subtle background glow */}
            <div
              className="absolute -top-6 -right-6 w-24 h-24 rounded-full opacity-[0.04] pointer-events-none"
              style={{ backgroundColor: stat.accent }}
            />

            <div className="flex items-start justify-between mb-4">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-gray-400">
                {stat.title}
              </p>
              <div
                className="flex items-center justify-center w-7 h-7 rounded-lg"
                style={{ backgroundColor: stat.accent + "12", }}
              >
                <Icon className="h-3.5 w-3.5" style={{ color: stat.accent }} />
              </div>
            </div>

            <p className="text-4xl font-bold text-gray-900 tracking-tight leading-none mb-2">
              {values[index]}
            </p>
            <p className="text-[11px] text-gray-400">{stat.description}</p>
          </div>
        );
      })}
    </div>
  );
};
