import { QrCode, CreditCard } from "lucide-react";
import type { TerminalNode } from "@/service/terminals";
import { MP_BLUE, type IntegrationType } from "@/types/integrations/mercadoPago/mpWizard";

interface Props {
  terminal: TerminalNode;
  onSelect: (type: IntegrationType) => void;
}

export const StepType = ({ terminal, onSelect }: Props) => (
  <div className="space-y-3">
    <p className="text-xs text-muted-foreground">
      Seleccioná el tipo de integración para{" "}
      <span className="font-semibold text-foreground">{terminal.name}</span>
    </p>
    <div className="grid grid-cols-2 gap-3">
      <button
        onClick={() => onSelect("QR")}
        className="flex flex-col items-start gap-3 p-4 rounded-xl border border-gray-200 hover:border-[#009EE3]/40 hover:bg-[#009EE3]/5 transition-all text-left group"
      >
        <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-gray-50 border border-gray-200 group-hover:bg-[#009EE3]/10 group-hover:border-[#009EE3]/30 transition-colors">
          <QrCode className="h-4 w-4 text-gray-400 group-hover:text-[#009EE3] transition-colors" />
        </div>
        <div>
          <p className="text-sm font-semibold text-gray-800">QR</p>
          <p className="text-[11px] text-gray-400 mt-0.5 leading-tight">
            Cobro por QR del mostrador o pantalla
          </p>
        </div>
      </button>

      <button
        onClick={() => onSelect("POINT")}
        className="relative flex flex-col items-start gap-3 p-4 rounded-xl border border-gray-200 hover:border-[#009EE3]/40 hover:bg-[#009EE3]/5 transition-all text-left group"
      >
        <span
          className="absolute top-2.5 right-2.5 text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full"
          style={{ backgroundColor: `${MP_BLUE}1A`, color: MP_BLUE }}
        >
          Completo
        </span>
        <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-gray-50 border border-gray-200 group-hover:bg-[#009EE3]/10 group-hover:border-[#009EE3]/30 transition-colors">
          <CreditCard className="h-4 w-4 text-gray-400 group-hover:text-[#009EE3] transition-colors" />
        </div>
        <div>
          <p className="text-sm font-semibold text-gray-800">Point</p>
          <p className="text-[11px] text-gray-400 mt-0.5 leading-tight">
            Postnet físico + QR incluido
          </p>
        </div>
      </button>
    </div>
    <div className="flex items-start gap-2 px-3 py-2.5 rounded-lg bg-amber-50 border border-amber-200">
      <span className="text-amber-500 text-sm leading-none mt-0.5">⚠</span>
      <p className="text-[11px] text-amber-700 leading-snug">
        Para usar <span className="font-semibold">Point</span> necesitás un postnet físico de Mercado Pago. Si no tenés uno, elegí <span className="font-semibold">QR</span>.
      </p>
    </div>
  </div>
);
