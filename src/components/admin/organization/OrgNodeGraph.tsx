import { Spinner } from "@/components/ui/spinner";
import type { LocationNode } from "@/service/locations";
import { getOrgTree } from "@/service/organizations";
import { getLastClosedTerminalSessions, getOpenTerminalSessions, type TerminalNode } from "@/service/terminals";
import { useQuery } from "@tanstack/react-query";
import { Building2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { AddLocationGhostNode } from "./components/AddLocationGhostNode";
import { LocationNodeCard } from "./components/LocationNodeCard";
import { OrgUsersSection } from "./components/OrgUsersSection";
import { OrgIntegrationsCard } from "./components/OrgIntegrationsCard";
import { MpWizardDialog } from "@/components/mpIntegration/MpWizardDialog";
import { AfipConfigDialog } from "@/components/afipIntegration/AfipConfigDialog";

// ── Main graph ────────────────────────────────────────────────────────────────
interface Props {
  orgId: string;
}

export const OrgNodeGraph = ({ orgId }: Props) => {
  const [wizardTarget, setWizardTarget] = useState<{
    location: LocationNode;
    terminal: TerminalNode;
    initialType: "QR" | "POINT";
  } | null>(null);
  const [afipDialogOpen, setAfipDialogOpen] = useState(false);

  const { data: org, isLoading, isError } = useQuery({
    queryKey: ["superadmin-org-tree", orgId],
    queryFn: () => getOrgTree(orgId),
    enabled: !!orgId,
  });

  console.log("Org tree data:", org);

  const { data: openSessions = [] } = useQuery({
    queryKey: ["terminal-sessions-open", orgId],
    queryFn: () => getOpenTerminalSessions(orgId),
    enabled: !!orgId,
  });

  const { data: closedSessions = [] } = useQuery({
    queryKey: ["terminal-sessions-closed", orgId],
    queryFn: () => getLastClosedTerminalSessions(orgId),
    enabled: !!orgId,
  });


  // ── Grab-to-pan ───────────────────────────────────────────────────────────
  const scrollRef = useRef<HTMLDivElement>(null);
  // const spotlightRef = useRef<HTMLDivElement>(null);
  const isDragging = useRef(false);
  const startX = useRef(0);
  const startY = useRef(0);
  const startScrollLeft = useRef(0);
  const startScrollTop = useRef(0);
  const [isGrabbing, setIsGrabbing] = useState(false);
  const [isScrollable, setIsScrollable] = useState(false);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const check = () =>
      setIsScrollable(el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight);
    check();
    const observer = new ResizeObserver(check);
    observer.observe(el);
    if (el.firstElementChild) observer.observe(el.firstElementChild);
    return () => observer.disconnect();
  }, [org]);

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isScrollable) return;
    if ((e.target as HTMLElement).closest("[data-no-drag]")) return;
    if (!scrollRef.current?.contains(e.target as Node)) return;
    isDragging.current = true;
    startX.current = e.clientX;
    startY.current = e.clientY;
    startScrollLeft.current = scrollRef.current?.scrollLeft ?? 0;
    startScrollTop.current = scrollRef.current?.scrollTop ?? 0;
    setIsGrabbing(true);
    e.preventDefault();
  };

  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      if (!isDragging.current || !scrollRef.current) return;
      scrollRef.current.scrollLeft = startScrollLeft.current - (e.clientX - startX.current);
      scrollRef.current.scrollTop = startScrollTop.current - (e.clientY - startY.current);
    };
    const onMouseUp = () => {
      if (!isDragging.current) return;
      isDragging.current = false;
      setIsGrabbing(false);
    };
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
    return () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };
  }, []);

  const openSessionsMap = new Map(openSessions.map((s) => [s.terminal_id, s]));
  const closedSessionsMap = new Map(closedSessions.map((s) => [s.terminal_id, s]));

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-48">
        <Spinner />
      </div>
    );
  }

  if (isError || !org) {
    return (
      <div className="text-destructive text-sm">
        No se pudo cargar el árbol de la organización.
      </div>
    );
  }

  const locations = (org.locations ?? []).sort((a, b) => a?.name?.localeCompare(b?.name ?? "") ?? 0);

  return (
    <>
      <div className="space-y-4">
        {/* Header */}


        <div className="p-4">
          <h1 className="text-3xl font-bold text-foreground">Mi Organización</h1>
          <p className="text-muted-foreground">Gestioná tus Puntos de venta, depósitos, terminales e integraciones con MP y AFIP</p>
        </div>

        {/* Tree */}
        <div
          className="relative rounded-xl overflow-hidden scale-95 noWebKitScrollbar"
          style={{
            maxWidth: "calc(100vw - var(--width-sidebar) - 1rem)",
            backgroundImage: "radial-gradient(circle, #cbd0d8 1.1px, transparent 1.1px)",
            backgroundSize: "22px 22px",
          }}
        // onMouseMove={(e) => {
        //   const rect = e.currentTarget.getBoundingClientRect();
        //   if (spotlightRef.current) {
        //     spotlightRef.current.style.background = `radial-gradient(circle 160px at ${e.clientX - rect.left}px ${e.clientY - rect.top}px, rgba(0,0,0,0.09) 0%, transparent 100%)`;
        //   }
        // }}
        // onMouseLeave={() => {
        //   if (spotlightRef.current) spotlightRef.current.style.background = "none";
        // }}
        >
          {/* <div ref={spotlightRef} className="absolute inset-0 pointer-events-none z-0" /> */}
          <div
            ref={scrollRef}
            className="overflow-auto pb-4 select-none relative z-10 p-16"
            style={{ height: "75vh", cursor: isGrabbing ? "grabbing" : isScrollable ? "grab" : "default" }}
            onMouseDown={handleMouseDown}
          >
            <div className="flex flex-col items-center min-w-max">
              {/* Org root node */}
              <div data-no-drag className="relative group w-full max-w-md cursor-default">
                <div className="bg-white rounded-xl shadow-md border border-gray-100 border-t-4 border-t-[#1e3a8a] px-5 py-4 flex flex-col gap-3">
                  {/* Header row */}
                  <div className="flex items-center gap-3">
                    <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-[#1e3a8a] shrink-0 shadow-sm">
                      <Building2 className="h-5 w-5 text-white" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-gray-900 leading-tight">{org.organization_name}</p>
                      <p className="text-[10px] text-gray-400 mt-0.5">ID: {org.organization_id ?? "—"}</p>
                    </div>
                    {/* Stats */}
                    <div className="flex items-center gap-3 shrink-0">
                      <div className="text-center">
                        <p className="text-lg font-bold text-[#1e3a8a] tabular-nums leading-none">{locations.length}</p>
                        <p className="text-[9px] font-semibold uppercase tracking-wider text-gray-400 mt-0.5">Loc.</p>
                      </div>
                      <div className="w-px h-8 bg-gray-100" />
                      <div className="text-center">
                        <p className="text-lg font-bold text-[#1e3a8a] tabular-nums leading-none">{org.max_terminals}</p>
                        <p className="text-[9px] font-semibold uppercase tracking-wider text-gray-400 mt-0.5">Max cajas</p>
                      </div>
                    </div>
                  </div>

                  {/* Divider */}
                  <div className="h-px bg-gray-50" />

                  {/* Users */}
                  <OrgUsersSection users={org.users ?? []} />
                </div>
                <OrgIntegrationsCard
                  afipConfigured={!!org.afip_id}
                  onOpenAfip={() => setAfipDialogOpen(true)}
                />
              </div>

              {/* Connector */}
              <div className="w-px h-8 bg-gray-200" />

              {/* Locations row */}
              <div className="relative">
                {locations.length > 0 && (
                  <div className="absolute top-0 left-0 right-0 h-px bg-gray-200" />
                )}
                <div className="flex items-start gap-44 px-4">
                  {locations.map((loc) => (
                    <div key={loc.location_id} data-no-drag className="cursor-default">
                      <LocationNodeCard
                        location={loc}
                        orgId={orgId}
                        openSessionsMap={openSessionsMap}
                        closedSessionsMap={closedSessionsMap}
                        onOpenWizard={(terminal, type) => setWizardTarget({ location: loc, terminal, initialType: type })}
                      />
                    </div>
                  ))}
                  <div data-no-drag className="cursor-default">
                    <AddLocationGhostNode orgId={orgId} />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <AfipConfigDialog
        open={afipDialogOpen}
        onOpenChange={setAfipDialogOpen}
        orgId={orgId}
      />

      {wizardTarget && (
        <MpWizardDialog
          open
          onOpenChange={(open) => !open && setWizardTarget(null)}
          location={wizardTarget.location}
          terminal={wizardTarget.terminal}
          orgId={orgId}
          initialType={wizardTarget.initialType}
        />
      )}
    </>
  );
};
