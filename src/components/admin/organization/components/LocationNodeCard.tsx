import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { DeleteTableElementPopUp } from "@/components/admin/deleteTableElementPopUp";
import { deleteLocation, clearLocationMpStore, type LocationNode } from "@/service/locations";
import { type TerminalNode, type TerminalSessionInfo } from "@/service/terminals";
import { formatLocationType } from "@/utils/locations";
import { Store, Warehouse } from "lucide-react";
import { AddTerminalGhostNode } from "./AddTerminalGhostNode";
import { TerminalNodeCard } from "./TerminalNodeCard";
import { EditLocationDialog } from "./EditLocationDialog";
import { LocationIntegrationsCard } from "./LocationIntegrationsCard";

export const LocationNodeCard = ({
  location,
  orgId,
  openSessionsMap,
  closedSessionsMap,
  onOpenWizard,
}: {
  location: LocationNode;
  orgId: string;
  openSessionsMap: Map<number, TerminalSessionInfo>;
  closedSessionsMap: Map<number, TerminalSessionInfo>;
  onOpenWizard: (terminal: TerminalNode, type: "QR" | "POINT") => void;
}) => {
  const queryClient = useQueryClient();
  const [isUnlinkingStore, setIsUnlinkingStore] = useState(false);

  const isStore = location.type === "STORE";
  const Icon = isStore ? Store : Warehouse;
  const locationColor = location.location_colors?.location_color ?? null;
  const accentColor = locationColor ?? (isStore ? "#06b6d4" : "#f97316");

  const terminals = (location.terminals ?? []).sort((a, b) => a.name.localeCompare(b.name));
  const masterTerminal = terminals.find((t) => t.is_master);
  const secondaryTerminals = terminals.filter((t) => !t.is_master);
  const hasMaster = !!masterTerminal;
  const allTerminals = [...(masterTerminal ? [masterTerminal] : []), ...secondaryTerminals];

  const handleUnlinkStore = async () => {
    setIsUnlinkingStore(true);
    try {
      await clearLocationMpStore(location.location_id);
      queryClient.invalidateQueries({ queryKey: ["superadmin-org-tree", orgId] });
    } finally {
      setIsUnlinkingStore(false);
    }
  };

  return (
    <div className="flex flex-col items-center gap-0">
      {/* Location card */}
      <div className="group relative w-52">
        <div
          className="w-52 bg-white rounded-xl shadow-sm border border-gray-100 border-t-[3px] overflow-hidden hover:shadow-md transition-shadow duration-150"
          style={{ borderTopColor: accentColor }}
        >
          {/* Card top: type badge + edit */}
          <div className="flex items-center justify-between px-3 pt-3 pb-1">
            <span
              className="text-[9px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-full border"
              style={{
                color: accentColor,
                borderColor: accentColor + "33",
                backgroundColor: accentColor + "15",
              }}
            >
              {formatLocationType(location.type)}
            </span>
            <EditLocationDialog orgId={orgId} location={location} />
          </div>

          {/* Icon + Name */}
          <div className="px-3 pb-2">
            <div className="flex items-center gap-2 mb-0.5">
              <Icon className="h-4 w-4 shrink-0" style={{ color: accentColor }} />
              <p className="text-sm font-bold text-gray-900 leading-tight truncate">{location.name}</p>
            </div>
            <p className="text-[11px] text-gray-400">
              {terminals.length} caja{terminals.length !== 1 ? "s" : ""}
            </p>
          </div>

          {/* Footer: address */}
          {location.addr_raw && (
            <div className="border-t border-gray-50 px-3 py-2">
              <p className="text-[10px] text-gray-300 truncate">{location.addr_raw}</p>
            </div>
          )}
        </div>

        {/* Floating integrations card */}
        <LocationIntegrationsCard
          mpStoreId={location.mp_store_id ?? null}
          isUnlinking={isUnlinkingStore}
          onUnlink={handleUnlinkStore}
        />

        {/* Delete button */}
        <div className="absolute -bottom-1.5 -right-1.5 opacity-0 group-hover:opacity-100 transition-opacity duration-150">
          <DeleteTableElementPopUp
            elementId={location.location_id}
            queryKey={["superadmin-org-tree", orgId]}
            deleteFn={(id) => deleteLocation(Number(id))}
            elementName={location?.name || ""}
            successMsgDescription={`Locación "${location.name}" eliminada`}
          />
        </div>
      </div>

      {/* Vertical connector */}
      <div className="w-px h-6 bg-gray-200" />

      {/* Terminals row */}
      <div className="relative flex flex-col items-start justify-center gap-4">
        {allTerminals.length > 0 && (
          <div className="absolute top-0 left-0 right-0 h-px bg-gray-200" />
        )}
        {allTerminals.map((terminal) => (
          <TerminalNodeCard
            key={terminal.terminal_id}
            terminal={terminal}
            orgId={orgId}
            currentMaster={masterTerminal}
            openSession={openSessionsMap.get(terminal.terminal_id) ?? null}
            lastClosedSession={closedSessionsMap.get(terminal.terminal_id) ?? null}
            onOpenWizard={onOpenWizard}
          />
        ))}
        <AddTerminalGhostNode
          orgId={orgId}
          locationId={location.location_id}
          locationName={location?.name || ""}
          hasMaster={hasMaster}
        />
      </div>
    </div>
  );
};
