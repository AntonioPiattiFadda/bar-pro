import { CategoriesChart } from "@/pages/admin/dashboard/components/CategoriesChart";
import { SalesChart } from "@/pages/admin/dashboard/components/SalesChart";
import { StatsCards } from "@/pages/admin/dashboard/components/StatsCards";
import { useAppSelector } from "@/hooks/useUserData";
import EmployeeDashboard from "./EmployeeDashboard";

const Dashboard = () => {
  const { role } = useAppSelector((state) => state.user);

  if (role === "EMPLOYEE") {
    return <EmployeeDashboard />;
  }

  const now = new Date();
  const from = new Date(now);
  from.setDate(from.getDate() - 30);
  const dateRange = `${from.toLocaleDateString("es-AR", { day: "2-digit", month: "short" })} — ${now.toLocaleDateString("es-AR", { day: "2-digit", month: "short", year: "numeric" })}`;

  return (
    <div className="min-h-full bg-gray-50/40">
      <div className="max-w-7xl mx-auto px-6 py-8 space-y-8">

        {/* Header */}
        <div className="flex items-end justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#1e3a8a]/40 mb-1">
              Panel de control
            </p>
            <h1 className="text-3xl font-bold text-gray-900 tracking-tight">
              Dashboard
            </h1>
          </div>
          <div className="text-right">
            <p className="text-[10px] font-semibold uppercase tracking-widest text-gray-400 mb-0.5">
              Período
            </p>
            <p className="text-sm font-medium text-gray-600">{dateRange}</p>
          </div>
        </div>

        {/* Stats */}
        <StatsCards />

        {/* Sales chart — full width hero */}
        <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
          <div className="px-6 pt-6 pb-2 flex items-start justify-between">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-gray-400 mb-1">
                Ingresos
              </p>
              <h2 className="text-base font-semibold text-gray-900">
                Ventas diarias
              </h2>
            </div>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-300 mt-1">
              Últimos 30 días
            </span>
          </div>
          <SalesChart />
        </div>

        {/* Bottom row */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
            <div className="px-6 pt-6 pb-2">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-gray-400 mb-1">
                Inventario
              </p>
              <h2 className="text-base font-semibold text-gray-900">
                Distribución por categorías
              </h2>
            </div>
            <CategoriesChart />
          </div>

          {/* Placeholder for future panel */}
          <div className="bg-white rounded-2xl border border-dashed border-gray-200 flex items-center justify-center min-h-[280px]">
            <div className="text-center space-y-1">
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-gray-300">
                Próximamente
              </p>
              <p className="text-sm text-gray-400">Más métricas</p>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};

export default Dashboard;
