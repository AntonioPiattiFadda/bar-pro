import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MP_BLUE, type PointSubStep } from "@/types/integrations/mercadoPago/mpWizard";

interface Props {
  pointSubStep: PointSubStep;
  devices: { id: string; operating_mode: string; pos_id?: string | number; store_id?: string }[];
  selectedDevice: string | null;
  isLoading: boolean;
  error: string | null;
  onLoadDevices: () => void;
  onActivatePDV: () => void;
  onSetSelectedDevice: (id: string) => void;
  onRetry: () => void;
}

export const StepPointDevice = ({
  pointSubStep, devices, selectedDevice, isLoading, error,
  onLoadDevices, onActivatePDV, onSetSelectedDevice, onRetry,
}: Props) => {
  const selectedDeviceData = devices.find((d) => d.id === selectedDevice);
  const isAssociated = selectedDeviceData
    ? Number(selectedDeviceData.pos_id) > 0
    : false;

  return (
    <div className="space-y-4">
      {pointSubStep === "instructions" ? (
        <>
          <div className="space-y-2.5 p-4 rounded-xl border border-gray-100 bg-gray-50">
            <p className="text-xs font-semibold text-gray-700 mb-1">Vinculá tu terminal Point:</p>
            {[
              'Encendé la terminal Point',
              'Seleccioná "Soy responsable del negocio"',
              'Abrí la app de Mercado Pago en tu celular',
              'Tocá el ícono QR en la barra inferior',
              'Escaneá el QR que muestra la terminal',
              'Seleccioná la sucursal y la caja en la terminal',
            ].map((instruction, i) => (
              <div key={i} className="flex items-start gap-2.5">
                <div
                  className="flex items-center justify-center w-5 h-5 rounded-full shrink-0 mt-0.5"
                  style={{ backgroundColor: `${MP_BLUE}1A`, border: `1px solid ${MP_BLUE}33` }}
                >
                  <span className="text-[10px] font-bold" style={{ color: MP_BLUE }}>{i + 1}</span>
                </div>
                <p className="text-xs text-gray-600 leading-tight">{instruction}</p>
              </div>
            ))}
          </div>
          {error && <p className="text-xs text-destructive">{error}</p>}
          <Button
            onClick={onLoadDevices}
            disabled={isLoading}
            className="w-full h-11 rounded-xl text-sm font-semibold text-white transition-colors"
            style={{ backgroundColor: MP_BLUE }}
          >
            {isLoading ? (
              <><Loader2 className="h-3.5 w-3.5 animate-spin mr-2" />Buscando terminales...</>
            ) : (
              "Ya la vinculé →"
            )}
          </Button>
        </>
      ) : (
        <>
          <div className="space-y-2">
            {devices.length === 0 ? (
              <div className="flex flex-col items-center gap-2 py-4">
                <p className="text-xs text-muted-foreground text-center">
                  No se encontraron terminales vinculadas.
                </p>
                <button
                  onClick={onRetry}
                  className="text-xs font-medium hover:underline"
                  style={{ color: MP_BLUE }}
                >
                  Volver a intentar
                </button>
              </div>
            ) : (
              devices.map((device) => (
                <button
                  key={device.id}
                  onClick={() => onSetSelectedDevice(device.id)}
                  className={`w-full flex items-center gap-3 p-3 rounded-lg border text-left transition-all ${selectedDevice === device.id
                    ? "border-[#009EE3] bg-[#009EE3]/5"
                    : "border-gray-200 hover:border-gray-300 bg-gray-50"
                    }`}
                >
                  <div
                    className="h-2 w-2 rounded-full shrink-0"
                    style={{ backgroundColor: selectedDevice === device.id ? MP_BLUE : "#d1d5db" }}
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-mono font-semibold text-gray-700 truncate">{device.id}</p>
                    <p className="text-[10px] text-gray-400">{device.operating_mode}</p>
                  </div>
                  {Number(device.pos_id) > 0 ? (
                    <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded-full bg-green-50 border border-green-200 text-green-600">
                      {device.operating_mode === "PDV" ? "PDV" : "Asociada"}
                    </span>
                  ) : (
                    <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-600">
                      Sin asociar
                    </span>
                  )}
                </button>
              ))
            )}
          </div>
          {selectedDevice && !isAssociated && (
            <p className="text-xs text-amber-600 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
              Esta terminal no está asociada a ninguna caja. Seguí los pasos de vinculación desde la app de MP en el celular.
            </p>
          )}
          {error && <p className="text-xs text-destructive">{error}</p>}
          <Button
            onClick={onActivatePDV}
            disabled={isLoading || !selectedDevice || !isAssociated}
            className="w-full h-11 rounded-xl text-sm font-semibold text-white transition-colors"
            style={{ backgroundColor: MP_BLUE }}
          >
            {isLoading ? (
              <><Loader2 className="h-3.5 w-3.5 animate-spin mr-2" />Activando...</>
            ) : selectedDeviceData?.operating_mode === "PDV" ? (
              "Ya está en modo PDV — Continuar"
            ) : (
              "Activar modo PDV"
            )}
          </Button>
        </>
      )}
    </div>
  );
}
