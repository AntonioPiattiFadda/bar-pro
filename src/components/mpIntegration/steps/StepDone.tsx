import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { TerminalNode } from "@/service/terminals";
import { MP_BLUE, type IntegrationType } from "@/types/integrations/mercadoPago/mpWizard";

interface Props {
  integrationType: IntegrationType | null;
  terminal: TerminalNode;
  qrImageUrl: string | null;
  onClose: () => void;
}

export const StepDone = ({ integrationType, terminal, qrImageUrl, onClose }: Props) => (
  <div className="flex flex-col items-center gap-4 py-2">
    <div className="flex items-center justify-center w-14 h-14 rounded-full bg-green-50 border border-green-200">
      <Check className="h-7 w-7 text-green-600" />
    </div>
    <div className="text-center space-y-1">
      <p className="text-sm font-semibold text-gray-800">
        {integrationType === "POINT" ? "QR y Point configurados" : "QR configurado"}
      </p>
      <p className="text-xs text-gray-400">
        La caja <span className="font-medium text-gray-600">{terminal.name}</span> ya puede cobrar con Mercado Pago.
      </p>
    </div>
    {qrImageUrl && (
      <div className="flex flex-col items-center gap-2">
        <img
          src={qrImageUrl}
          alt="QR del mostrador"
          className="w-36 h-36 object-contain border border-gray-100 rounded-lg p-2"
        />
        <button
          onClick={() => window.open(qrImageUrl, "_blank")}
          className="text-xs hover:underline"
          style={{ color: MP_BLUE }}
        >
          Imprimir QR del mostrador
        </button>
      </div>
    )}
    <Button
      onClick={onClose}
      className="w-full h-11 rounded-xl text-sm font-semibold bg-gray-900 hover:bg-gray-800 text-white transition-colors"
    >
      Cerrar
    </Button>
  </div>
);
