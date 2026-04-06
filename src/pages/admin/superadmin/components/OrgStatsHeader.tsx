import { getOrganizationsWithLocationCount } from "@/service/organizations";
import { useQuery } from "@tanstack/react-query";
import { Building2, MapPin, AlertTriangle, CheckCircle2 } from "lucide-react";
import { Spinner } from "@/components/ui/spinner";

const StatCard = ({
  label,
  value,
  icon: Icon,
  accentColor,
  dimColor,
  index,
}: {
  label: string;
  value: number;
  icon: React.ElementType;
  accentColor: string;
  dimColor: string;
  index: number;
}) => (
  <div
    className="relative flex flex-col justify-between p-5 rounded-sm overflow-hidden"
    style={{
      background: "rgba(255,255,255,0.02)",
      border: "1px solid rgba(255,255,255,0.05)",
      borderLeft: `2px solid ${accentColor}`,
      animationDelay: `${index * 80}ms`,
    }}
  >
    {/* background number ghost */}
    <span
      className="absolute -right-2 -bottom-3 text-8xl font-mono font-black select-none pointer-events-none leading-none"
      style={{ color: dimColor, opacity: 0.4 }}
    >
      {value}
    </span>

    <div className="flex items-start justify-between mb-4 relative z-10">
      <span
        className="text-[10px] font-mono tracking-[0.25em] uppercase"
        style={{ color: "rgba(148,163,184,0.6)" }}
      >
        {label}
      </span>
      <Icon
        className="h-3.5 w-3.5 shrink-0"
        style={{ color: accentColor, opacity: 0.7 }}
      />
    </div>

    <span
      className="text-5xl font-mono font-black leading-none relative z-10 tabular-nums"
      style={{ color: accentColor }}
    >
      {value}
    </span>

    <div
      className="mt-4 h-px w-full"
      style={{ background: `linear-gradient(to right, ${accentColor}40, transparent)` }}
    />
  </div>
);

export const OrgStatsHeader = () => {
  const { data: orgs, isLoading, isError } = useQuery({
    queryKey: ["superadmin-orgs"],
    queryFn: getOrganizationsWithLocationCount,
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-48">
        <Spinner />
      </div>
    );
  }

  if (isError || !orgs) {
    return (
      <div className="text-red-400 text-sm font-mono">
        ERROR — no se pudo cargar la infraestructura.
      </div>
    );
  }

  const totalOrgs = orgs.length;
  const totalLocations = orgs.reduce(
    (acc, org) => acc + (org.locations?.[0]?.count ?? 0),
    0
  );
  const orgsWithoutLocations = orgs.filter(
    (org) => (org.locations?.[0]?.count ?? 0) === 0
  ).length;
  const healthyOrgs = totalOrgs - orgsWithoutLocations;

  const stats = [
    {
      label: "Organizaciones",
      value: totalOrgs,
      icon: Building2,
      accentColor: "#f59e0b",
      dimColor: "#78350f",
    },
    {
      label: "Locaciones",
      value: totalLocations,
      icon: MapPin,
      accentColor: "#22d3ee",
      dimColor: "#164e63",
    },
    {
      label: "Operativas",
      value: healthyOrgs,
      icon: CheckCircle2,
      accentColor: "#10b981",
      dimColor: "#064e3b",
    },
    {
      label: "Sin locaciones",
      value: orgsWithoutLocations,
      icon: AlertTriangle,
      accentColor: orgsWithoutLocations > 0 ? "#f97316" : "#334155",
      dimColor: orgsWithoutLocations > 0 ? "#7c2d12" : "#1e293b",
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1
          className="text-4xl font-mono font-black tracking-tight leading-none"
          style={{ color: "#e2e8f0" }}
        >
          Panel de{" "}
          <span style={{ color: "#f59e0b" }}>Infraestructura</span>
        </h1>
        <p className="mt-2 text-xs font-mono tracking-[0.2em] uppercase text-slate-600">
          Acceso cross-tenant — todos los tenants
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {stats.map((stat, i) => (
          <StatCard key={stat.label} {...stat} index={i} />
        ))}
      </div>
    </div>
  );
};
