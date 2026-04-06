import { Plus, X, Loader2 } from "lucide-react";
import mpLogo from "@/assets/icons/mercado-pago-logo.png";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

const MP_BLUE = "#009EE3";

function deriveQrTemplatePdf(imageUrl: string) {
  const lastSlash = imageUrl.lastIndexOf("/");
  const basePath = imageUrl.substring(0, lastSlash + 1);
  const nameWithoutExt = imageUrl.substring(lastSlash + 1).replace(".png", "");
  return `${basePath}template_${nameWithoutExt}.pdf`;
}

function IntegrationRow({
  label,
  configured,
  isUnlinking,
  subtitle,
  onOpen,
  onUnlink,
}: {
  label: string;
  configured: boolean;
  isUnlinking: boolean;
  subtitle?: string;
  onOpen: () => void;
  onUnlink: () => void;
}) {
  return (
    <div
      className={`flex items-center justify-between px-2 py-1.5 rounded-lg border transition-all ${configured ? "border-[#009EE3]/20" : "border-dashed border-gray-200"
        }`}
      style={configured ? { backgroundColor: `${MP_BLUE}1A` } : undefined}
    >
      {/* Left: logo + label + subtitle */}
      <div className="flex flex-col min-w-0">
        <div className="flex items-center gap-1">
          <img src={mpLogo} alt="MP" className={`h-3 w-auto shrink-0 ${configured ? "" : "opacity-30"}`} />
          <span className={`text-[9px] font-bold uppercase tracking-wider ${configured ? "text-gray-600" : "text-gray-300"}`}>
            {label}
          </span>
        </div>
        {subtitle && (
          <span className="text-[8px] text-gray-400 font-mono truncate max-w-[72px]">{subtitle}</span>
        )}
      </div>

      {/* Right: status + action */}
      <div className="flex items-center gap-1 shrink-0">
        {configured ? (
          <>
            <div className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: MP_BLUE }} />
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <button
                  type="button"
                  disabled={isUnlinking}
                  className="text-red-400 hover:text-red-600 transition-colors cursor-pointer"
                >
                  {isUnlinking
                    ? <Loader2 className="h-2.5 w-2.5 animate-spin" />
                    : <X className="h-2.5 w-2.5" />
                  }
                </button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Desasociar integración {label}</AlertDialogTitle>
                  <AlertDialogDescription>
                    Se eliminará la asociación de la integración {label} con esta terminal. La caja en Mercado Pago no se elimina.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                  <AlertDialogAction onClick={onUnlink} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                    Desasociar
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </>
        ) : (
          <button
            type="button"
            onClick={onOpen}
            className="text-green-500 hover:text-green-600 transition-colors cursor-pointer"
          >
            <Plus className="h-3 w-3" />
          </button>
        )}
      </div>
    </div>
  );
}

export const TerminalIntegrationsCard = ({
  mpQrImageUrl,
  mpPointDeviceId,
  isUnlinkingQr,
  isUnlinkingPoint,
  onOpenWizard,
  onUnlinkQr,
  onUnlinkPoint,
}: {
  mpQrImageUrl: string | null;
  mpPointDeviceId: string | null;
  isUnlinkingQr: boolean;
  isUnlinkingPoint: boolean;
  onOpenWizard: (type: "QR" | "POINT") => void;
  onUnlinkQr: () => void;
  onUnlinkPoint: () => void;
}) => {
  return (
    <div className="absolute left-[100%] top-1/2 -translate-y-1/2 z-10 flex items-center">
      <div className="h-px w-4 bg-gray-200" />
      <div className="bg-white border border-gray-100 rounded-xl shadow-sm w-36 p-2.5 space-y-1.5">
        <p className="text-[9px] font-semibold uppercase tracking-widest text-muted-foreground/40">
          Integraciones
        </p>
        <IntegrationRow
          label="QR"
          configured={!!mpQrImageUrl}
          isUnlinking={isUnlinkingQr}
          onOpen={() => onOpenWizard("QR")}
          onUnlink={onUnlinkQr}
        />
        {mpQrImageUrl && (() => {
          const templatePdf = deriveQrTemplatePdf(mpQrImageUrl);
          return (
            <a
              href={templatePdf}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-1 px-2 py-1 rounded-lg border border-dashed border-[#009EE3]/30 text-[#009EE3] hover:bg-[#009EE3]/10 transition-colors"
            >
              <span className="text-[8px] font-semibold uppercase tracking-wider">Descargar QR de caja</span>
            </a>
          );
        })()}
        <IntegrationRow
          label="Point"
          configured={!!mpPointDeviceId}
          isUnlinking={isUnlinkingPoint}
          subtitle={mpPointDeviceId ? (mpPointDeviceId.split("__")[1] ?? mpPointDeviceId) : undefined}
          onOpen={() => onOpenWizard("POINT")}
          onUnlink={onUnlinkPoint}
        />
      </div>
    </div>
  );
};
