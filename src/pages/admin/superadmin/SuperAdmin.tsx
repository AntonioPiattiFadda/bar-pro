import { useSearchParams } from "react-router-dom";
import { OrgStatsHeader } from "./components/OrgStatsHeader";
import { OrgSelector } from "./components/OrgSelector";
import { OrgNodeGraph } from "@/components/admin/organization/OrgNodeGraph";

const SuperAdmin = () => {
  const [searchParams] = useSearchParams();
  const orgId = searchParams.get("orgId");

  return (
    <div
      className="min-h-screen text-slate-200"
      style={{
        background: "#07090e",
        backgroundImage: `radial-gradient(circle, rgba(255,255,255,0.025) 1px, transparent 1px)`,
        backgroundSize: "24px 24px",
      }}
    >
      {/* Identity strip */}
      <div
        className="border-b px-6 py-2 flex items-center justify-between"
        style={{ borderColor: "rgba(245,158,11,0.15)", background: "rgba(245,158,11,0.03)" }}
      >
        <div className="flex items-center gap-3">
          <span
            className="text-[10px] font-mono tracking-[0.35em] uppercase"
            style={{ color: "#f59e0b" }}
          >
            Pediclick
          </span>
          <span className="text-slate-700 font-mono text-xs">/</span>
          <span className="text-[10px] font-mono tracking-[0.35em] uppercase text-slate-500">
            Superadmin Console
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span
            className="inline-block h-1.5 w-1.5 rounded-full animate-pulse"
            style={{ background: "#10b981" }}
          />
          <span className="text-[10px] font-mono text-slate-600 tracking-widest">
            SISTEMA ACTIVO
          </span>
        </div>
      </div>

      <div className="px-6 py-8 space-y-10 max-w-6xl mx-auto">
        <OrgStatsHeader />

        <div
          className="h-px w-full"
          style={{
            background:
              "linear-gradient(to right, transparent, rgba(245,158,11,0.2), transparent)",
          }}
        />

        <div className="space-y-8">
          <OrgSelector />

          {orgId && (
            <div
              className="rounded-sm p-6"
              style={{
                background: "rgba(255,255,255,0.015)",
                border: "1px solid rgba(255,255,255,0.05)",
              }}
            >
              <OrgNodeGraph orgId={orgId} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default SuperAdmin;
