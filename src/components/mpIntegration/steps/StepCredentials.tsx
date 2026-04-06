import { Loader2, ChevronRight, QrCode } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { LocationNode } from "@/service/locations";
import type { CredMode, IntegrationType } from "@/types/integrations/mercadoPago/mpWizard";

interface Props {
  credMode: CredMode;
  integrationType: IntegrationType | null;
  location: LocationNode;
  accessToken: string;
  isLoading: boolean;
  error: string | null;
  tutorialStep: 1 | 2;
  onSetCredMode: (mode: CredMode) => void;
  onSetTutorialStep: (step: 1 | 2) => void;
  onSetAccessToken: (token: string) => void;
  onValidateToken: () => void;
  onBack: () => void;
}

export const StepCredentials = ({
  credMode,
  accessToken, isLoading, error, tutorialStep,
  onSetCredMode, onSetTutorialStep, onSetAccessToken,
  onValidateToken, onBack,
}: Props) => {
  if (credMode === "checking") {
    return (
      <div className="flex items-center justify-center py-8 gap-2 text-xs text-gray-400">
        <Loader2 className="h-4 w-4 animate-spin" />
        Buscando credenciales existentes...
      </div>
    );
  }

  if (credMode === "choice") {
    return (
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={() => onSetCredMode("input")}
            className="flex flex-col items-start gap-3 p-4 rounded-xl border border-gray-200 hover:border-[#009EE3]/40 hover:bg-[#009EE3]/5 transition-all text-left group"
          >
            <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-gray-50 border border-gray-200 group-hover:bg-[#009EE3]/10 group-hover:border-[#009EE3]/30 transition-colors">
              <ChevronRight className="h-4 w-4 text-gray-400 group-hover:text-[#009EE3] transition-colors" />
            </div>
            <div>
              <p className="text-sm font-semibold text-gray-800">Ya tengo el token</p>
              <p className="text-[11px] text-gray-400 mt-0.5 leading-tight">Ingresá tu Access Token directamente</p>
            </div>
          </button>

          <button
            onClick={() => onSetCredMode("tutorial")}
            className="flex flex-col items-start gap-3 p-4 rounded-xl border border-gray-200 hover:border-[#009EE3]/40 hover:bg-[#009EE3]/5 transition-all text-left group"
          >
            <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-gray-50 border border-gray-200 group-hover:bg-[#009EE3]/10 group-hover:border-[#009EE3]/30 transition-colors">
              <QrCode className="h-4 w-4 text-gray-400 group-hover:text-[#009EE3] transition-colors" />
            </div>
            <div>
              <p className="text-sm font-semibold text-gray-800">No tengo el token</p>
              <p className="text-[11px] text-gray-400 mt-0.5 leading-tight">Te explicamos cómo obtenerlo</p>
            </div>
          </button>
        </div>
        <button
          onClick={onBack}
          className="w-full h-11 rounded-xl text-sm font-medium text-gray-500 bg-white hover:bg-gray-50 border border-gray-200 transition-colors"
        >
          Volver
        </button>
      </div>
    );
  }

  if (credMode === "tutorial") {
    const TUTORIAL_STEPS = [
      {
        n: 1,
        title: "Ingresá al portal de desarrolladores",
        body: "Abrí el siguiente enlace en tu navegador para acceder al portal de MercadoPago Developers.",
        cta: (
          <a
            href="https://www.mercadopago.com.ar/developers/es"
            target="_blank"
            rel="noopener noreferrer"
            className="w-full flex items-center justify-center h-11 rounded-xl text-sm font-semibold text-white transition-colors"
            style={{ backgroundColor: "#111827" }}
          >
            Ir al portal →
          </a>
        ),
      },
      {
        n: 2,
        title: "Iniciá sesión con tu cuenta de MP",
        body: 'En el portal, hacé clic en "Iniciar sesión" y entrá con la cuenta que usarás para cobrar.',
        cta: null,
      },
    ] as const;

    const current = TUTORIAL_STEPS[tutorialStep - 1];
    const isLast = tutorialStep === TUTORIAL_STEPS.length;

    return (
      <div className="space-y-4">
        <div>
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-bold uppercase tracking-widest text-gray-400">
              {current.title}
            </span>
            <span className="text-[11px] text-gray-400 tabular-nums">
              {tutorialStep} / {TUTORIAL_STEPS.length}
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-gray-100 overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{ width: `${(tutorialStep / TUTORIAL_STEPS.length) * 100}%`, backgroundColor: "#111827" }}
            />
          </div>
        </div>

        <div className="w-full aspect-video rounded-xl border border-gray-100 bg-gray-50 flex items-center justify-center">
          <span className="text-[11px] text-gray-300">Imagen del paso {current.n}</span>
        </div>

        <p className="text-sm text-gray-500 leading-relaxed text-center">{current.body}</p>

        {current.cta ?? (isLast ? (
          <button
            onClick={() => onSetCredMode("input")}
            className="w-full h-11 rounded-xl text-sm font-semibold text-white transition-colors"
            style={{ backgroundColor: "#111827" }}
          >
            Ya tengo el token →
          </button>
        ) : (
          <button
            onClick={() => onSetTutorialStep(2)}
            className="w-full h-11 rounded-xl text-sm font-semibold text-white transition-colors"
            style={{ backgroundColor: "#111827" }}
          >
            Siguiente →
          </button>
        ))}

        <button
          onClick={() => tutorialStep > 1 ? onSetTutorialStep((tutorialStep - 1) as 1 | 2) : onSetCredMode("choice")}
          className="w-full h-11 rounded-xl text-sm font-medium text-gray-500 bg-white hover:bg-gray-50 border border-gray-200 transition-colors"
        >
          Volver
        </button>
      </div>
    );
  }

  // input mode
  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <Label className="text-xs text-gray-500">Access Token</Label>
        <Input
          value={accessToken}
          onChange={(e) => onSetAccessToken(e.target.value)}
          placeholder="APP_USR-..."
          type="password"
          className="h-10 text-sm font-mono"
        />
      </div>
      {error && <p className="text-xs text-destructive">{error}</p>}
      <button
        onClick={onValidateToken}
        disabled={isLoading || !accessToken.trim()}
        className="w-full h-11 rounded-xl text-sm font-semibold text-white disabled:opacity-50 transition-colors"
        style={{ backgroundColor: "#111827" }}
      >
        {isLoading ? (
          <span className="flex items-center justify-center gap-2">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />Validando...
          </span>
        ) : "Validar y continuar"}
      </button>
      <button
        onClick={() => onSetCredMode("choice")}
        className="w-full h-11 rounded-xl text-sm font-medium text-gray-500 bg-white hover:bg-gray-50 border border-gray-200 transition-colors"
      >
        Volver
      </button>
    </div>
  );
};
