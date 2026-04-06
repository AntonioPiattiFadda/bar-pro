import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Eye, EyeOff, Upload, FileKey2, FileText, ExternalLink, Loader2, Check } from "lucide-react";
import arcaIcon from "@/assets/icons/arca_icon.png";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { upsertAfipCredentials } from "@/service/afip";
import type { AfipCondicionFiscal, AfipEnvironment } from "@/types/integrations/afip";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orgId: string;
}

const PEM_CERTIFICATE_REGEX = /-----BEGIN CERTIFICATE-----[\s\S]+-----END CERTIFICATE-----/;
const PEM_PRIVATE_KEY_REGEX = /-----BEGIN (RSA )?PRIVATE KEY-----[\s\S]+-----END (RSA )?PRIVATE KEY-----/;

// ── PEM textarea con upload ───────────────────────────────────────────────────
function PemUploader({
  label,
  icon: Icon,
  value,
  onChange,
  error,
  hidden,
}: {
  label: string;
  icon: React.ElementType;
  value: string;
  onChange: (val: string) => void;
  error?: string;
  hidden?: boolean;
}) {
  const [showKey, setShowKey] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => onChange((ev.target?.result as string) ?? "");
    reader.readAsText(file);
    e.target.value = "";
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <Label className="text-[11px] font-bold uppercase tracking-widest text-gray-400 flex items-center gap-1.5">
          <Icon className="h-3 w-3" />
          {label}
        </Label>
        <div className="flex items-center gap-2">
          {hidden && (
            <button
              type="button"
              onClick={() => setShowKey((v) => !v)}
              className="text-gray-400 hover:text-gray-600 transition-colors"
            >
              {showKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            </button>
          )}
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex items-center gap-1 text-[10px] font-semibold text-gray-500 hover:text-gray-800 transition-colors"
          >
            <Upload className="h-3 w-3" />
            Subir archivo
          </button>
          <input ref={fileRef} type="file" accept=".crt,.key,.pem" className="hidden" onChange={handleFile} />
        </div>
      </div>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Pegá el contenido PEM o usá Subir archivo"
        rows={3}
        className={`w-full rounded-xl border bg-gray-50 px-3 py-2 text-[11px] font-mono resize-none focus:outline-none focus:ring-2 focus:ring-gray-900/20 focus:border-gray-400 transition-colors placeholder:text-gray-300 ${
          hidden && !showKey ? "text-transparent selection:bg-transparent" : "text-gray-700"
        } ${error ? "border-destructive" : "border-gray-200"}`}
        spellCheck={false}
        autoComplete="off"
      />
      {error && <p className="text-[10px] text-destructive">{error}</p>}
    </div>
  );
}

// ── Done screen ───────────────────────────────────────────────────────────────
function DoneScreen({ onClose }: { onClose: () => void }) {
  return (
    <div className="flex flex-col items-center gap-4 py-2">
      <div className="flex items-center justify-center w-14 h-14 rounded-full bg-green-50 border border-green-200">
        <Check className="h-7 w-7 text-green-600" />
      </div>
      <div className="text-center space-y-1">
        <p className="text-sm font-semibold text-gray-800">AFIP configurado</p>
        <p className="text-xs text-gray-400">
          Las credenciales fueron guardadas correctamente. Ya podés emitir comprobantes electrónicos.
        </p>
      </div>
      <button
        onClick={onClose}
        className="w-full h-11 rounded-xl text-sm font-semibold text-white bg-gray-900 hover:bg-gray-800 transition-colors"
      >
        Cerrar
      </button>
    </div>
  );
}

// ── Main dialog ───────────────────────────────────────────────────────────────
export const AfipConfigDialog = ({ open, onOpenChange, orgId }: Props) => {
  const queryClient = useQueryClient();

  const [cuit, setCuit] = useState("");
  const [condicionFiscal, setCondicionFiscal] = useState<AfipCondicionFiscal>("RESPONSABLE_INSCRIPTO");
  const [puntoDeVenta, setPuntoDeVenta] = useState("");
  const [environment, setEnvironment] = useState<AfipEnvironment>("testing");
  const [certificate, setCertificate] = useState("");
  const [privateKey, setPrivateKey] = useState("");

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  const reset = () => {
    setCuit("");
    setCondicionFiscal("RESPONSABLE_INSCRIPTO");
    setPuntoDeVenta("");
    setEnvironment("testing");
    setCertificate("");
    setPrivateKey("");
    setErrors({});
    setServerError(null);
    setLoading(false);
    setDone(false);
  };

  const handleOpenChange = (v: boolean) => {
    if (!v) reset();
    onOpenChange(v);
  };

  const validate = () => {
    const e: Record<string, string> = {};
    if (!/^\d{11}$/.test(cuit)) e.cuit = "Debe tener exactamente 11 dígitos";
    const pdv = parseInt(puntoDeVenta, 10);
    if (!puntoDeVenta || isNaN(pdv) || pdv < 1) e.puntoDeVenta = "Debe ser un número mayor a 0";
    if (!certificate.trim()) e.certificate = "Requerido";
    else if (!PEM_CERTIFICATE_REGEX.test(certificate.trim())) e.certificate = "PEM inválido (debe incluir -----BEGIN CERTIFICATE-----)";
    if (!privateKey.trim()) e.privateKey = "Requerida";
    else if (!PEM_PRIVATE_KEY_REGEX.test(privateKey.trim())) e.privateKey = "PEM inválido (debe incluir -----BEGIN PRIVATE KEY-----)";
    return e;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs = validate();
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setLoading(true);
    setServerError(null);
    try {
      await upsertAfipCredentials({
        organization_id: orgId,
        cuit,
        certificate: certificate.trim(),
        private_key: privateKey.trim(),
        punto_de_venta: parseInt(puntoDeVenta, 10),
        condicion_fiscal: condicionFiscal,
        environment,
      });
      await queryClient.invalidateQueries({ queryKey: ["superadmin-org-tree", orgId] });
      setDone(true);
    } catch (err: unknown) {
      setServerError(err instanceof Error ? err.message : "Error al guardar las credenciales");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        className="max-w-sm overflow-hidden p-0 gap-0 mt-8"
        onInteractOutside={(e) => e.preventDefault()}
      >
        {/* Header */}
        {!done ? (
          <div className="px-6 pt-8 pb-4 border-b border-gray-100">
            <div className="flex items-center justify-between mb-1">
              <div className="flex items-center gap-2">
                <img src={arcaIcon} alt="AFIP" className="h-4 w-auto opacity-70" />
                <span className="text-[11px] font-bold uppercase tracking-widest text-gray-400">
                  Credenciales
                </span>
              </div>
            </div>
            <div className="h-1.5 w-full rounded-full bg-gray-100 overflow-hidden">
              <div className="h-full w-full rounded-full bg-gray-900" />
            </div>
          </div>
        ) : (
          <DialogHeader className="sr-only">
            <DialogTitle>Integración AFIP</DialogTitle>
          </DialogHeader>
        )}

        {/* Body */}
        <div className="px-6 pb-6 pt-5">
          {done ? (
            <DoneScreen onClose={() => handleOpenChange(false)} />
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">

              {/* Instrucciones colapsadas */}
              <div className="rounded-xl bg-gray-50 border border-gray-200 px-3 py-2.5 space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-widest text-gray-400">¿Cómo obtengo el certificado?</p>
                <ol className="text-[11px] text-gray-500 space-y-1 list-decimal list-inside leading-relaxed">
                  <li>Ingresá a AFIP con tu CUIT y Clave Fiscal</li>
                  <li>Ir a <span className="font-mono text-[10px]">Mis Servicios → wsfe → Administración de Certificados</span></li>
                  <li>Crear certificado y descargar el <span className="font-mono text-[10px]">.crt</span> y el <span className="font-mono text-[10px]">.key</span></li>
                </ol>
                <a
                  href="https://auth.afip.gob.ar/contribuyente_/login.xhtml"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[10px] font-semibold text-gray-500 hover:text-gray-800 transition-colors"
                >
                  <ExternalLink className="h-3 w-3" />
                  Abrir portal AFIP
                </a>
              </div>

              {/* CUIT */}
              <div className="space-y-1.5">
                <Label className="text-[11px] font-bold uppercase tracking-widest text-gray-400">CUIT</Label>
                <Input
                  value={cuit}
                  onChange={(e) => setCuit(e.target.value.replace(/\D/g, "").slice(0, 11))}
                  placeholder="20123456789"
                  maxLength={11}
                  className={`h-10 text-sm font-mono ${errors.cuit ? "border-destructive" : ""}`}
                />
                {errors.cuit && <p className="text-[10px] text-destructive">{errors.cuit}</p>}
              </div>

              {/* Condición fiscal + Punto de venta */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-[11px] font-bold uppercase tracking-widest text-gray-400">Condición fiscal</Label>
                  <Select value={condicionFiscal} onValueChange={(v) => setCondicionFiscal(v as AfipCondicionFiscal)}>
                    <SelectTrigger className="h-10 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="RESPONSABLE_INSCRIPTO" className="text-xs">Resp. Inscripto</SelectItem>
                      <SelectItem value="MONOTRIBUTISTA" className="text-xs">Monotributista</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-[11px] font-bold uppercase tracking-widest text-gray-400">Pto. de venta</Label>
                  <Input
                    type="number"
                    min={1}
                    placeholder="1"
                    value={puntoDeVenta}
                    onChange={(e) => setPuntoDeVenta(e.target.value)}
                    className={`h-10 text-sm ${errors.puntoDeVenta ? "border-destructive" : ""}`}
                  />
                  {errors.puntoDeVenta && <p className="text-[10px] text-destructive">{errors.puntoDeVenta}</p>}
                </div>
              </div>

              {/* Entorno */}
              <div className="space-y-1.5">
                <Label className="text-[11px] font-bold uppercase tracking-widest text-gray-400">Entorno</Label>
                <div className="flex rounded-xl border border-gray-200 overflow-hidden">
                  {(["testing", "production"] as const).map((env) => (
                    <button
                      key={env}
                      type="button"
                      onClick={() => setEnvironment(env)}
                      className={`flex-1 py-2 text-[11px] font-semibold transition-colors ${
                        environment === env
                          ? env === "production"
                            ? "bg-green-600 text-white"
                            : "bg-gray-900 text-white"
                          : "bg-white text-gray-400 hover:bg-gray-50"
                      }`}
                    >
                      {env === "testing" ? "Homologación" : "Producción"}
                    </button>
                  ))}
                </div>
              </div>

              {/* Certificado */}
              <PemUploader
                label="Certificado (.crt)"
                icon={FileText}
                value={certificate}
                onChange={setCertificate}
                error={errors.certificate}
              />

              {/* Clave privada */}
              <PemUploader
                label="Clave privada (.key)"
                icon={FileKey2}
                value={privateKey}
                onChange={setPrivateKey}
                error={errors.privateKey}
                hidden
              />

              {serverError && (
                <p className="text-xs text-destructive bg-red-50 border border-red-100 rounded-xl px-3 py-2">
                  {serverError}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full h-11 rounded-xl text-sm font-semibold text-white bg-gray-900 hover:bg-gray-800 disabled:opacity-50 transition-colors"
              >
                {loading ? (
                  <span className="flex items-center justify-center gap-2">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Guardando...
                  </span>
                ) : "Guardar credenciales"}
              </button>

              <button
                type="button"
                onClick={() => handleOpenChange(false)}
                disabled={loading}
                className="w-full h-11 rounded-xl text-sm font-medium text-gray-500 bg-white hover:bg-gray-50 border border-gray-200 transition-colors"
              >
                Cancelar
              </button>
            </form>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
