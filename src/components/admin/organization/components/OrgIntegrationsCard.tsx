import { Plus } from "lucide-react";
import arcaIcon from "@/assets/icons/arca_icon.png";

function IntegrationRow({
  label,
  logo,
  configured,
  onOpen,
}: {
  label: string;
  logo: string;
  configured: boolean;
  onOpen?: () => void;
}) {
  return (
    <div
      className={`flex items-center justify-between px-2 py-1.5 rounded-lg border transition-all ${
        configured ? "border-blue-200/60 bg-blue-50/40" : "border-dashed border-gray-200"
      }`}
    >
      <div className="flex items-center gap-1 min-w-0">
        <img src={logo} alt={label} className={`h-3 w-auto shrink-0 ${configured ? "" : "opacity-30"}`} />
        <span className={`text-[9px] font-bold uppercase tracking-wider ${configured ? "text-gray-600" : "text-gray-300"}`}>
          {label}
        </span>
      </div>
      <div className="flex items-center gap-1 shrink-0">
        {configured ? (
          <div className="h-1.5 w-1.5 rounded-full bg-blue-500" />
        ) : (
          <button
            type="button"
            onClick={onOpen}
            className="text-green-500 hover:text-green-600 transition-colors"
          >
            <Plus className="h-3 w-3" />
          </button>
        )}
      </div>
    </div>
  );
}

export const OrgIntegrationsCard = ({
  afipConfigured,
  onOpenAfip,
}: {
  afipConfigured: boolean;
  onOpenAfip: () => void;
}) => {
  return (
    <div className="absolute left-[100%] top-1/2 -translate-y-1/2 z-10 flex items-center">
      <div className="h-px w-4 bg-gray-200" />
      <div className="bg-white border border-gray-100 rounded-xl shadow-sm w-36 p-2.5 space-y-1.5">
        <p className="text-[9px] font-semibold uppercase tracking-widest text-muted-foreground/40">
          Integraciones
        </p>
        <IntegrationRow
          label="AFIP"
          logo={arcaIcon}
          configured={afipConfigured}
          onOpen={onOpenAfip}
        />
      </div>
    </div>
  );
};
