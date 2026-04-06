import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { DeleteTableElementPopUp } from "@/components/admin/deleteTableElementPopUp";
import { InfoTooltip } from "@/components/ui/InfoTooltip";
import { deleteTerminal, updateTerminalMpPos, updateTerminalMpPointDevice, type TerminalNode, type TerminalSessionInfo } from "@/service/terminals";
import { Monitor } from "lucide-react";
import { TerminalIntegrationsCard } from "./TerminalIntegrationsCard";
import { EditTerminalDialog } from "./EditTerminalDialog";

export const TerminalNodeCard = ({
  terminal,
  orgId,
  currentMaster,
  openSession,
  lastClosedSession,
  onOpenWizard,
}: {
  terminal: TerminalNode;
  orgId: string;
  currentMaster: TerminalNode | undefined;
  openSession: TerminalSessionInfo | null;
  lastClosedSession: TerminalSessionInfo | null;
  onOpenWizard: (terminal: TerminalNode, type: "QR" | "POINT") => void;
}) => {
  const queryClient = useQueryClient();
  const [isUnlinkingQr, setIsUnlinkingQr] = useState(false);
  const [isUnlinkingPoint, setIsUnlinkingPoint] = useState(false);

  const isMaster = terminal.is_master;
  const isOpen = openSession !== null;
  const session = isOpen ? openSession : lastClosedSession;
  const displayName = session ? (session.full_name ?? session.email ?? null) : null;
  const sessionTime = session
    ? isOpen
      ? new Date(session.opened_at).toLocaleString("es-AR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })
      : session.closed_at
        ? new Date(session.closed_at).toLocaleString("es-AR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })
        : null
    : null;

  const handleUnlinkQr = async () => {
    setIsUnlinkingQr(true);
    try {
      await updateTerminalMpPos(terminal.terminal_id, {
        mp_pos_id: null,
        mp_pos_external_id: null,
        mp_qr_uuid: null,
        mp_qr_image_url: null,
      });
      queryClient.invalidateQueries({ queryKey: ["superadmin-org-tree", orgId] });
    } finally {
      setIsUnlinkingQr(false);
    }
  };

  const handleUnlinkPoint = async () => {
    setIsUnlinkingPoint(true);
    try {
      await updateTerminalMpPointDevice(terminal.terminal_id, null);
      queryClient.invalidateQueries({ queryKey: ["superadmin-org-tree", orgId] });
    } finally {
      setIsUnlinkingPoint(false);
    }
  };

  return (
    <div className="flex flex-col items-center gap-0">
      <div className="w-px h-4 bg-gray-200" />
      <div className="group relative flex flex-col items-center gap-2 bg-white border border-gray-100 rounded-lg px-3 pt-9 pb-3 w-36 shadow-sm hover:shadow-md transition-shadow duration-150">
        {/* Master / Secundaria flag — top-left */}
        <div className="absolute top-1.5 left-1.5 flex items-center gap-0.5">
          {isMaster ? (
            <>
              <span className="text-[9px] font-semibold uppercase tracking-widest px-1.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-500">
                master
              </span>
              <InfoTooltip message="Caja principal de la ubicación. Solo puede haber una por ubicación y es la responsable de sincronizar datos." />
            </>
          ) : (
            <span className="text-[9px] font-semibold uppercase tracking-widest px-1.5 py-0.5 rounded-full bg-gray-50 border border-gray-200 text-gray-400">
              secundaria
            </span>
          )}
        </div>
        {/* Monitor icon */}
        <div className={`flex items-center justify-center w-9 h-9 rounded-lg border ${isMaster ? "bg-amber-50 border-amber-200" : "bg-gray-50 border-gray-100"}`}>
          <Monitor className={`h-4 w-4 ${isMaster ? "text-amber-500" : "text-gray-400"}`} />
        </div>
        {/* Name */}
        <span className="text-[11px] font-semibold text-gray-700 text-center leading-tight w-full break-words">
          {terminal.name}
        </span>
        {/* Session status badge */}
        <div className={`flex items-center gap-1 px-1.5 py-0.5 rounded-full border text-[9px] font-semibold uppercase tracking-wider ${isOpen ? "bg-green-50 border-green-200 text-green-600" : "bg-red-50 border-red-200 text-red-400"
          }`}>
          <div className={`h-1.5 w-1.5 rounded-full ${isOpen ? "bg-green-500" : "bg-red-400"}`} />
          {isOpen ? "Abierta" : "Cerrada"}
        </div>
        {/* Session info */}
        {session && (
          <div className="text-[9px] text-gray-400 text-center leading-tight space-y-0.5">
            {displayName && <p className="font-medium text-gray-500 truncate w-full">{displayName}</p>}
            {sessionTime && (
              <>
                <p className="text-gray-300 uppercase tracking-wider text-[8px]">
                  {isOpen ? "Abierta desde" : "Cerrada el"}
                </p>
                <p>{sessionTime}</p>
              </>
            )}
          </div>
        )}
        {/* Edit button — top-right on group hover */}
        <EditTerminalDialog orgId={orgId} terminal={terminal} currentMaster={currentMaster} />
        {/* Delete button — bottom-right on group hover */}
        <div className="absolute -bottom-1.5 -right-1.5 opacity-0 group-hover:opacity-100 transition-opacity duration-150">
          <DeleteTableElementPopUp
            elementId={terminal.terminal_id}
            queryKey={["superadmin-org-tree", orgId]}
            deleteFn={(id) => deleteTerminal(Number(id))}
            elementName={terminal.name}
            successMsgDescription={`Caja "${terminal.name}" eliminada`}
          />
        </div>
        {/* Integrations card */}
        <TerminalIntegrationsCard
          mpQrImageUrl={terminal.mp_qr_image_url ?? null}
          mpPointDeviceId={terminal.mp_point_device_id ?? null}
          isUnlinkingQr={isUnlinkingQr}
          isUnlinkingPoint={isUnlinkingPoint}
          onOpenWizard={(type) => onOpenWizard(terminal, type)}
          onUnlinkQr={handleUnlinkQr}
          onUnlinkPoint={handleUnlinkPoint}
        />
      </div>
    </div>
  );
};
