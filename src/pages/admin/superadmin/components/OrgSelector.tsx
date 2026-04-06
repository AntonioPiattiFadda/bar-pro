import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { getOrganizationsWithLocationCount } from "@/service/organizations";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { ChevronRight } from "lucide-react";

export const OrgSelector = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedOrgId = searchParams.get("orgId") ?? "";

  const { data: orgs, isLoading } = useQuery({
    queryKey: ["superadmin-orgs"],
    queryFn: getOrganizationsWithLocationCount,
  });

  const selectedOrg = orgs?.find(
    (o) => String(o.organization_id) === selectedOrgId
  );

  const handleChange = (value: string) => {
    setSearchParams({ orgId: value });
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <ChevronRight className="h-3 w-3" style={{ color: "#f59e0b" }} />
        <span
          className="text-[10px] font-mono tracking-[0.3em] uppercase"
          style={{ color: "rgba(148,163,184,0.5)" }}
        >
          Drill-down por organización
        </span>
      </div>

      <div className="flex items-center gap-4">
        <Select
          value={selectedOrgId}
          onValueChange={handleChange}
          disabled={isLoading}
        >
          <SelectTrigger
            className="w-72 font-mono text-sm rounded-sm"
            style={{
              background: "rgba(255,255,255,0.03)",
              border: "1px solid rgba(255,255,255,0.08)",
              borderBottom: "1px solid rgba(245,158,11,0.4)",
              color: selectedOrgId ? "#f59e0b" : "#475569",
            }}
          >
            <SelectValue placeholder="— seleccionar organización —" />
          </SelectTrigger>
          <SelectContent
            className="font-mono text-sm rounded-sm"
            style={{
              background: "#0d1117",
              border: "1px solid rgba(255,255,255,0.08)",
            }}
          >
            {orgs?.map((org) => (
              <SelectItem
                key={org.organization_id}
                value={String(org.organization_id)}
                className="focus:bg-amber-400/10 focus:text-amber-300 text-slate-300 cursor-pointer"
              >
                <span className="flex items-center gap-3">
                  <span style={{ color: "#f59e0b", opacity: 0.5 }}>#</span>
                  {org.organization_name}
                  <span className="text-slate-600 text-xs ml-auto">
                    {org.locations?.[0]?.count ?? 0} loc
                  </span>
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {selectedOrg && (
          <div
            className="flex items-center gap-2 px-3 py-1.5 rounded-sm"
            style={{
              background: "rgba(245,158,11,0.06)",
              border: "1px solid rgba(245,158,11,0.15)",
            }}
          >
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ background: "#f59e0b" }}
            />
            <span className="text-xs font-mono" style={{ color: "#f59e0b" }}>
              max {selectedOrg.max_terminals} cajas
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
