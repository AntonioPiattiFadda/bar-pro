import { getOrgById } from "@/service/organizations";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { Spinner } from "@/components/ui/spinner";
import { MapPin, Store, Warehouse } from "lucide-react";

export const OrgDetail = () => {
  const [searchParams] = useSearchParams();
  const orgId = searchParams.get("orgId");

  const { data: org, isLoading, isError } = useQuery({
    queryKey: ["superadmin-org", orgId],
    queryFn: () => getOrgById(orgId!),
    enabled: !!orgId,
  });

  if (!orgId) {
    return (
      <div
        className="flex flex-col items-center justify-center h-48 gap-3 rounded-sm"
        style={{
          border: "1px dashed rgba(255,255,255,0.05)",
          background: "rgba(255,255,255,0.01)",
        }}
      >
        <span
          className="text-xs font-mono tracking-[0.3em] uppercase"
          style={{ color: "#1e3a5f" }}
        >
          — sin organización seleccionada —
        </span>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-48">
        <Spinner />
      </div>
    );
  }

  if (isError || !org) {
    return (
      <div className="text-red-400 text-sm font-mono">
        ERROR — no se pudo cargar la organización.
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <span
          className="text-[10px] font-mono tracking-[0.3em] uppercase"
          style={{ color: "rgba(148,163,184,0.4)" }}
        >
          Locaciones
        </span>
        <div
          className="h-px flex-1"
          style={{ background: "rgba(255,255,255,0.04)" }}
        />
        <span
          className="text-[10px] font-mono tabular-nums"
          style={{ color: "rgba(148,163,184,0.3)" }}
        >
          {org.locations.length} registradas
        </span>
      </div>

      {org.locations.length === 0 ? (
        <div
          className="flex items-center justify-center h-32 rounded-sm"
          style={{ border: "1px dashed rgba(255,255,255,0.05)" }}
        >
          <p className="text-xs font-mono tracking-widest text-slate-700">
            SIN LOCACIONES REGISTRADAS
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {org.locations.map((loc) => {
            const isStore = loc.type === "STORE";
            const Icon = isStore ? Store : Warehouse;
            const accentColor = isStore ? "#22d3ee" : "#fb923c";

            return (
              <div
                key={loc.location_id}
                className="rounded-sm p-4 flex flex-col gap-3 transition-all duration-200"
                style={{
                  background: "rgba(255,255,255,0.02)",
                  border: "1px solid rgba(255,255,255,0.05)",
                  borderLeft: `2px solid ${accentColor}`,
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Icon
                      className="h-3.5 w-3.5 shrink-0"
                      style={{ color: accentColor }}
                    />
                    <span
                      className="text-sm font-mono font-semibold truncate"
                      style={{ color: "#e2e8f0" }}
                    >
                      {loc.name}
                    </span>
                  </div>
                  <span
                    className="text-[9px] font-mono px-1.5 py-0.5 rounded-sm shrink-0 tracking-widest"
                    style={{
                      background: `${accentColor}15`,
                      color: accentColor,
                      border: `1px solid ${accentColor}30`,
                    }}
                  >
                    {loc.type}
                  </span>
                </div>

                {loc.addr_raw && (
                  <div className="flex items-center gap-1.5">
                    <MapPin
                      className="h-2.5 w-2.5 shrink-0"
                      style={{ color: "rgba(148,163,184,0.3)" }}
                    />
                    <span
                      className="text-[11px] font-mono truncate"
                      style={{ color: "rgba(148,163,184,0.4)" }}
                    >
                      {loc.addr_street} - {loc.addr_number}, {loc.addr_city}
                    </span>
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
