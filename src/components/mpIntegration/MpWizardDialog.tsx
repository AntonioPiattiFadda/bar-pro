/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { LocationNode } from "@/service/locations";
import type { TerminalNode } from "@/service/terminals";
import type { IntegrationCredential } from "@/types/integrations/integrationCredentials";
import mpLogo from "@/assets/icons/mercado-pago-logo.png";
import {
  validateMpToken,
  createMpStore,
  createMpPos,
  setMpCredentials,
  listMpStates,
  listMpCitiesByState,
  listMpPointDevices,
  activateMpPointPDV,
  listMpStores,
} from "@/service/mercadoPago";
import { upsertIntegrationCredential, getCredentialsByLocation, getMpCredentialSecrets } from "@/service/integrationCredentials";
import { updateTerminalMpPointDevice, updateTerminalMpPos } from "@/service/terminals";
import { updateLocationMpStore, clearLocationMpStore } from "@/service/locations";
import {
  type WizardStep,
  type CredMode,
  type StorePosPhase,
  type PointSubStep,
  type IntegrationType,
} from "@/types/integrations/mercadoPago/mpWizard";
import { StepType } from "./steps/StepType";
import { StepCredentials } from "./steps/StepCredentials";
import { StepStorePos } from "./steps/StepStorePos";
import { StepPointDevice } from "./steps/StepPointDevice";
import { StepDone } from "./steps/StepDone";

const MAIN_STEPS_QR: WizardStep[] = ["type", "credentials", "store_pos", "done"];
const MAIN_STEPS_POINT: WizardStep[] = ["type", "credentials", "store_pos", "point_device", "done"];
const STEP_LABEL: Partial<Record<WizardStep, string>> = {
  type: "Tipo",
  credentials: "Credencial",
  store_pos: "Configurar",
  point_device: "Point",
  done: "Listo",
};

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  location: LocationNode;
  terminal: TerminalNode;
  orgId: string;
  initialType?: "QR" | "POINT";
}

export const MpWizardDialog = ({ open, onOpenChange, location, terminal, orgId, initialType }: Props) => {
  const queryClient = useQueryClient();

  // Navigation
  const [step, setStep] = useState<WizardStep>("type");
  const [integrationType, setIntegrationType] = useState<IntegrationType | null>(null);

  // Credentials
  const [credMode, setCredMode] = useState<CredMode>("checking");
  const [tutorialStep, setTutorialStep] = useState<1 | 2>(1);
  const [accessToken, setAccessToken] = useState("");
  const [mpUserId, setMpUserId] = useState("");
  const [credentialId, setCredentialId] = useState<number | null>(null);

  // Store + POS
  const [storePosPhase, setStorePosPhase] = useState<StorePosPhase>({ phase: "form" });
  const [selectedState, setSelectedState] = useState("");
  const [selectedCity, setSelectedCity] = useState("");
  const [storeResult, setStoreResult] = useState<{ storeId: string; storeExternalId: string } | null>(null);

  const states = listMpStates();
  const cities = selectedState ? listMpCitiesByState(selectedState) : [];

  const normalize = (s: string) =>
    s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

  useEffect(() => {
    if (step !== "store_pos" || selectedState) return;
    const matchedState = states.find((s) => normalize(s.name) === normalize(location.addr_state ?? ""));
    if (!matchedState) return;
    setSelectedState(matchedState.id);
    const citiesForState = listMpCitiesByState(matchedState.id);
    const matchedCity = citiesForState.find((c) => normalize(c.name) === normalize(location.addr_city ?? ""));
    if (matchedCity) setSelectedCity(matchedCity.id);
  }, [step]); // eslint-disable-line react-hooks/exhaustive-deps

  const [qrImageUrl, setQrImageUrl] = useState<string | null>(null);

  // Point device
  const [pointSubStep, setPointSubStep] = useState<PointSubStep>("instructions");
  const [devices, setDevices] = useState<{ id: string; operating_mode: string; pos_id?: string | number; store_id?: string }[]>([]);
  const [selectedDevice, setSelectedDevice] = useState<string | null>(null);

  // Generic
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (initialType) {
      handleTypeSelect(initialType);
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const reset = () => {
    setStep("type");
    setIntegrationType(null);
    setCredMode("checking");
    setTutorialStep(1);
    setAccessToken("");
    setMpUserId("");
    setCredentialId(null);
    setStorePosPhase({ phase: "form" });
    setSelectedState("");
    setSelectedCity("");
    setStoreResult(null);
    setQrImageUrl(null);
    setPointSubStep("instructions");
    setDevices([]);
    setSelectedDevice(null);
    setIsLoading(false);
    setError(null);
  };

  const handleOpenChange = (v: boolean) => {
    if (!v) reset();
    onOpenChange(v);
  };

  // ── Actions ──────────────────────────────────────────────────────────────────

  const handleTypeSelect = async (type: IntegrationType) => {
    setIntegrationType(type);
    setStep("credentials");
    setCredMode("checking");
    try {
      const all = await getCredentialsByLocation(location.location_id);
      const matching = all.filter((c) => c.provider === "MERCADOPAGO");
      if (matching.length > 0) {
        await handleReuseCredential(matching[0]);
      } else {
        setCredMode("choice");
      }
    } catch (e) {
      console.error("[creds] error fetching credentials:", e);
      setCredMode("choice");
    }
  };

  const handleReuseCredential = async (cred: IntegrationCredential) => {
    setIsLoading(true);
    setError(null);
    try {
      const secrets = await getMpCredentialSecrets(cred.credential_id);
      if (!secrets) throw new Error("No se pudieron obtener las credenciales");
      setMpCredentials(secrets);
      setMpUserId(secrets.user_id);
      setCredentialId(cred.credential_id);

      if (location.mp_store_id) {
        setStorePosPhase({ phase: "store_done", storeId: location.mp_store_id, storeExternalId: location.mp_store_external_id ?? "" });
      } else {
        setStorePosPhase({ phase: "form" });
      }
      setStep("store_pos");
    } catch (e: any) {
      setError(e.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleValidateToken = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const result = await validateMpToken(accessToken);
      if ("error" in result) throw new Error(result.error);

      const userId = result.user_id;
      setMpUserId(userId);
      setMpCredentials({ access_token: accessToken, user_id: userId });

      const credId = await upsertIntegrationCredential({
        organizationId: orgId,
        locationId: location.location_id,
        provider: "MERCADOPAGO",
        accessToken,
        userId,
      });
      setCredentialId(credId);

      if (location.mp_store_id) {
        setStorePosPhase({
          phase: "store_done",
          storeId: location.mp_store_id,
          storeExternalId: location.mp_store_external_id ?? "",
        });
      } else {
        setStorePosPhase({ phase: "form" });
      }
      setStep("store_pos");
    } catch (e: any) {
      setError(e.message);
    } finally {
      setIsLoading(false);
    }
  };

  // Paso 1: solo crea la sucursal y se detiene — el usuario verá el resultado y clickeará de nuevo
  const handleCreateStore = async () => {
    setError(null);
    setStorePosPhase({ phase: "creating_store" });

    const storeRes = await createMpStore({
      user_id: mpUserId,
      name: location.name ?? "",
      street_name: location.addr_street ?? "",
      street_number: location.addr_number ?? "",
      city_name: (cities.find((c) => c.id === selectedCity)?.name ?? selectedCity) || (location.addr_city ?? ""),
      state_name: (states.find((s) => s.id === selectedState)?.name ?? selectedState) || (location.addr_state ?? ""),
      latitude: location.lat ?? 0,
      longitude: location.lng ?? 0,
      external_id: `PCS${Date.now()}`,
    });

    if ("error" in storeRes) {
      setStorePosPhase({ phase: "form" });
      setError(storeRes.error);
      return;
    }

    setStoreResult({ storeId: storeRes.store_id, storeExternalId: storeRes.store_external_id });

    try {
      await updateLocationMpStore(location.location_id, {
        mp_store_id: storeRes.store_id,
        mp_store_external_id: storeRes.store_external_id,
        mp_credential_id: credentialId!,
      });
      queryClient.invalidateQueries({ queryKey: ["superadmin-org-tree", orgId] });
    } catch (e: any) {
      setStorePosPhase({ phase: "form" });
      setError(e.message);
      return;
    }

    // Se detiene aquí — el usuario hace click de nuevo para crear la caja
    setStorePosPhase({ phase: "store_done", storeId: storeRes.store_id, storeExternalId: storeRes.store_external_id });
  };

  // Paso 2: crea la caja (la sucursal ya existe — sea previa o recién creada)
  const handleCreatePos = async () => {
    setError(null);

    // Si la terminal ya tiene una caja en MP, reutilizarla sin crear una nueva
    if (terminal.mp_pos_id) {
      setQrImageUrl(terminal.mp_qr_image_url ?? null);
      setStorePosPhase({ phase: "pos_done", qrImageUrl: terminal.mp_qr_image_url ?? null });
      await new Promise((r) => setTimeout(r, 600));
      setStep(integrationType === "POINT" ? "point_device" : "done");
      return;
    }

    let finalStoreId = location.mp_store_id ?? storeResult?.storeId;
    let finalStoreExternalId = location.mp_store_external_id ?? storeResult?.storeExternalId;

    // Si los IDs vienen de la DB (no de una store recién creada), verificamos que existan en MP
    if (location.mp_store_id && !storeResult) {
      const storesRes = await listMpStores();
      if ("stores" in storesRes && storesRes.stores) {
        const match = storesRes.stores.find((s) => s.id === finalStoreId);
        if (!match) {
          // Store stale — la limpiamos de la DB y creamos una nueva automáticamente
          try {
            await clearLocationMpStore(location.location_id);
            queryClient.invalidateQueries({ queryKey: ["superadmin-org-tree", orgId] });
          } catch { /* non-blocking */ }

          setStorePosPhase({ phase: "creating_store" });
          const storeRes = await createMpStore({
            user_id: mpUserId,
            name: location.name ?? "",
            street_name: location.addr_street ?? "",
            street_number: location.addr_number ?? "",
            city_name: location.addr_city ?? "",
            state_name: location.addr_state ?? "",
            latitude: location.lat ?? 0,
            longitude: location.lng ?? 0,
            external_id: `PCS${Date.now()}`,
          });
          if ("error" in storeRes) {
            setStorePosPhase({ phase: "form" });
            setError(`La sucursal anterior no existe en MP. No se pudo crear una nueva: ${storeRes.error}`);
            return;
          }

          try {
            await updateLocationMpStore(location.location_id, {
              mp_store_id: storeRes.store_id,
              mp_store_external_id: storeRes.store_external_id,
              mp_credential_id: credentialId!,
            });
            queryClient.invalidateQueries({ queryKey: ["superadmin-org-tree", orgId] });
          } catch { /* non-blocking */ }

          finalStoreId = storeRes.store_id;
          finalStoreExternalId = storeRes.store_external_id;
          setStoreResult({ storeId: storeRes.store_id, storeExternalId: storeRes.store_external_id });
        }
        // Actualizamos external_id si cambió o estaba vacío
        if (match && match.external_id && match.external_id !== finalStoreExternalId) {
          finalStoreExternalId = match.external_id;
          try {
            await updateLocationMpStore(location.location_id, {
              mp_store_id: finalStoreId!,
              mp_store_external_id: finalStoreExternalId,
              mp_credential_id: credentialId!,
            });
            queryClient.invalidateQueries({ queryKey: ["superadmin-org-tree", orgId] });
          } catch { /* non-blocking */ }
        }
      }
    }

    // Si tenemos store_id pero no external_id, lo buscamos en MP
    if (finalStoreId && !finalStoreExternalId) {
      // Garantizamos que mpCredentials esté cargado (puede ser null si se recargó la página)
      if (credentialId) {
        try {
          const secrets = await getMpCredentialSecrets(credentialId);
          if (secrets) setMpCredentials(secrets);
        } catch (e) {
          console.error("[pos] error cargando credenciales:", e);
        }
      }
      const storesRes = await listMpStores();
      console.log("[pos] listMpStores resultado:", JSON.stringify(storesRes).slice(0, 300));
      if ("stores" in storesRes && storesRes.stores) {
        const match = storesRes.stores.find((s) => s.id === finalStoreId);
        console.log("[pos] store encontrado en MP:", match ? `id=${match.id} external_id=${match.external_id}` : "NO ENCONTRADO");
        if (match?.external_id) {
          finalStoreExternalId = match.external_id;
          try {
            await updateLocationMpStore(location.location_id, {
              mp_store_id: finalStoreId,
              mp_store_external_id: finalStoreExternalId,
              mp_credential_id: credentialId!,
            });
            queryClient.invalidateQueries({ queryKey: ["superadmin-org-tree", orgId] });
          } catch { /* non-blocking */ }
        }
      }
      if (!finalStoreExternalId) {
        setError("No se pudo obtener el external_id de la sucursal. Actualizá la página e intentá de nuevo.");
        return;
      }
    }

    setStorePosPhase({ phase: "creating_pos" });

    const posRes = await createMpPos({
      name: `Caja - ${terminal.name}`,
      store_id: finalStoreId!,
      external_store_id: finalStoreExternalId!,
      external_id: `PCP${Date.now()}`,
      category: 621102,
    });

    console.log("[pos] respuesta createMpPos:", posRes);

    if ("error" in posRes) {
      setStorePosPhase(
        storeResult
          ? { phase: "store_done", storeId: storeResult.storeId, storeExternalId: storeResult.storeExternalId }
          : { phase: "store_done", storeId: finalStoreId!, storeExternalId: finalStoreExternalId! }
      );
      setError(posRes.error);
      return;
    }

    try {
      await updateTerminalMpPos(terminal.terminal_id, {
        mp_pos_id: posRes.pos_id,
        mp_pos_external_id: posRes.pos_external_id,
        mp_qr_uuid: posRes.qr_uuid ?? null,
        mp_qr_image_url: posRes.qr_image_url ?? null,
      });
      setQrImageUrl(posRes.qr_image_url ?? null);
      queryClient.invalidateQueries({ queryKey: ["superadmin-org-tree", orgId] });
    } catch (e: any) {
      setError(e.message);
      return;
    }

    setStorePosPhase({ phase: "pos_done", qrImageUrl: posRes.qr_image_url });
    await new Promise((r) => setTimeout(r, 600));
    setStep(integrationType === "POINT" ? "point_device" : "done");
  };

  const handleCreateStorePos = () => {
    const phase = storePosPhase.phase;
    const hasExistingStore = !!location.mp_store_id;
    if (hasExistingStore || phase === "store_done") {
      return handleCreatePos();
    }
    return handleCreateStore();
  };

  const handleLoadDevices = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const storeId = location.mp_store_id ?? storeResult?.storeId ?? "";
      console.log("[point] fetcheando terminales — storeId:", storeId || "(sin filtro)");
      const devs = await listMpPointDevices();
      console.log("[point] terminales recibidas:", devs.length, devs.map((d) => ({
        id: d.id, operating_mode: d.operating_mode, store_id: d.store_id, pos_id: d.pos_id,
      })));
      setDevices(devs);
      setPointSubStep("devices");
    } catch (e: any) {
      console.error("[point] error al fetchear terminales:", e);
      setError(e.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleActivatePDV = async () => {
    if (!selectedDevice) return;
    setIsLoading(true);
    setError(null);
    try {
      const device = devices.find((d) => d.id === selectedDevice);
      if (device?.operating_mode !== "PDV") {
        const result = await activateMpPointPDV(selectedDevice);
        if ("error" in result) {
          console.warn("[point] no se pudo cambiar a modo PDV (no bloqueante):", result.error);
        }
      }
      await updateTerminalMpPointDevice(terminal.terminal_id, selectedDevice);
      queryClient.invalidateQueries({ queryKey: ["superadmin-org-tree", orgId] });
      setStep("done");
    } catch (e: any) {
      setError(e.message);
    } finally {
      setIsLoading(false);
    }
  };

  // ── Render ────────────────────────────────────────────────────────────────────

  const mainSteps = integrationType === "POINT" ? MAIN_STEPS_POINT : MAIN_STEPS_QR;
  const currentIdx = mainSteps.indexOf(step);

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        className="max-w-sm overflow-hidden p-0 gap-0 mt-8"
        onInteractOutside={(e) => e.preventDefault()}
      >
        {step !== "done" && currentIdx >= 0 ? (
          <div className="px-6 pt-8 pb-4 border-b border-gray-100">
            <div className="flex items-center justify-between mb-1">
              <div className="flex items-center gap-2">
                <img src={mpLogo} alt="MP" className="h-4 w-auto opacity-70" />
                <span className="text-[11px] font-bold uppercase tracking-widest text-gray-400">
                  {STEP_LABEL[step]}
                </span>
              </div>
              <span className="text-[11px] text-gray-400 tabular-nums">
                {currentIdx + 1} / {mainSteps.length}
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-gray-100 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${((currentIdx + 1) / mainSteps.length) * 100}%`,
                  backgroundColor: "#111827",
                }}
              />
            </div>
            <div className="flex items-center gap-1 mt-3">
              <span className="text-[10px] text-gray-400">{terminal.name}</span>
              <span className="text-gray-300">·</span>
              <span className="text-[10px] text-gray-400">{location.name}</span>
            </div>
          </div>
        ) : (
          <DialogHeader className="sr-only">
            <DialogTitle>Integración Mercado Pago</DialogTitle>
          </DialogHeader>
        )}

        <div className="px-6 pb-6 pt-5">
          {step === "type" && (
            <StepType terminal={terminal} onSelect={handleTypeSelect} />
          )}
          {step === "credentials" && (
            <StepCredentials
              credMode={credMode}
              integrationType={integrationType}
              location={location}
              accessToken={accessToken}
              isLoading={isLoading}
              error={error}
              tutorialStep={tutorialStep}
              onSetCredMode={setCredMode}
              onSetTutorialStep={setTutorialStep}
              onSetAccessToken={setAccessToken}
              onValidateToken={handleValidateToken}
              onBack={() => setStep("type")}
            />
          )}
          {step === "store_pos" && (
            <StepStorePos
              storePosPhase={storePosPhase}
              location={location}
              selectedState={selectedState}
              selectedCity={selectedCity}
              storeResult={storeResult}
              states={states}
              cities={cities}
              error={error}
              onCreateStorePos={handleCreateStorePos}
              onSetState={(v) => { setSelectedState(v); setSelectedCity(""); }}
              onSetCity={setSelectedCity}
            />
          )}
          {step === "point_device" && (
            <StepPointDevice
              pointSubStep={pointSubStep}
              devices={devices}
              selectedDevice={selectedDevice}
              isLoading={isLoading}
              error={error}
              onLoadDevices={handleLoadDevices}
              onActivatePDV={handleActivatePDV}
              onSetSelectedDevice={setSelectedDevice}
              onRetry={() => { setPointSubStep("instructions"); setDevices([]); }}
            />
          )}
          {step === "done" && (
            <StepDone
              integrationType={integrationType}
              terminal={terminal}
              qrImageUrl={qrImageUrl}
              onClose={() => handleOpenChange(false)}
            />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
