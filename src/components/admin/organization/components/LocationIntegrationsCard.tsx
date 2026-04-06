import { X, Loader2 } from "lucide-react";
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

export const LocationIntegrationsCard = ({
  mpStoreId,
  isUnlinking,
  onUnlink,
}: {
  mpStoreId: string | null;
  isUnlinking: boolean;
  onUnlink: () => void;
}) => {
  return (
    <div className="absolute left-[100%] top-1/2 -translate-y-1/2 z-10 flex items-center">
      <div className="h-px w-4 bg-gray-200" />
      <div className="bg-white border border-gray-100 rounded-xl shadow-sm w-36 p-2.5 space-y-1.5">
        <p className="text-[9px] font-semibold uppercase tracking-widest text-muted-foreground/40">
          Integraciones
        </p>
        <div
          className={`flex items-center justify-between px-2 py-1.5 rounded-lg border transition-all ${
            mpStoreId ? "border-[#009EE3]/20" : "border-dashed border-gray-200"
          }`}
          style={mpStoreId ? { backgroundColor: `${MP_BLUE}1A` } : undefined}
        >
          <div className="flex items-center gap-1 min-w-0">
            <img src={mpLogo} alt="MP" className={`h-3 w-auto shrink-0 ${mpStoreId ? "" : "opacity-30"}`} />
            <span className={`text-[9px] font-bold uppercase tracking-wider ${mpStoreId ? "text-gray-600" : "text-gray-300"}`}>
              Store
            </span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {mpStoreId ? (
              <>
                <div className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: MP_BLUE }} />
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <button
                      type="button"
                      disabled={isUnlinking}
                      className="text-red-400 hover:text-red-600 transition-colors"
                    >
                      {isUnlinking
                        ? <Loader2 className="h-2.5 w-2.5 animate-spin" />
                        : <X className="h-2.5 w-2.5" />
                      }
                    </button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Desasociar sucursal MP</AlertDialogTitle>
                      <AlertDialogDescription>
                        Se eliminará la asociación de la sucursal de Mercado Pago con esta locación. La sucursal en Mercado Pago no se elimina.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancelar</AlertDialogCancel>
                      <AlertDialogAction
                        onClick={onUnlink}
                        className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                      >
                        Desasociar
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </>
            ) : (
              <div className="h-1.5 w-1.5 rounded-full bg-gray-200" />
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
