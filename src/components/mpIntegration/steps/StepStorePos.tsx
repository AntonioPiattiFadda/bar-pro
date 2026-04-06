/* eslint-disable @typescript-eslint/no-explicit-any */
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import type { LocationNode } from "@/service/locations";
import type { StorePosPhase } from "@/types/integrations/mercadoPago/mpWizard";
import { StatusRow } from "../StatusRow";
import { MapPin } from "lucide-react";

interface Props {
  storePosPhase: StorePosPhase;
  location: LocationNode;
  selectedState: string;
  selectedCity: string;
  storeResult: { storeId: string; storeExternalId: string } | null;
  states: { id: string; name: string }[];
  cities: { id: string; name: string }[];
  error: string | null;
  onCreateStorePos: () => void;
  onSetState: (v: string) => void;
  onSetCity: (v: string) => void;
}

export const StepStorePos = ({
  storePosPhase, location, selectedState, selectedCity,
  storeResult, states, cities, error,
  onCreateStorePos, onSetState, onSetCity,
}: Props) => {
  const storeName = location.name ?? "";
  const phase = storePosPhase.phase;
  const isRunning = phase === "creating_store" || phase === "creating_pos";
  const hasExistingStore = !!location.mp_store_id;
  const hasAddress = !!(location.addr_street || location.addr_raw);

  const storeSection = hasExistingStore ? (
    <StatusRow icon="check" label="Sucursal existente" sub={`ID: ${location.mp_store_id}`} />
  ) : phase === "creating_store" ? (
    <StatusRow icon="loading" label="Creando sucursal en MP..." />
  ) : phase === "store_done" || phase === "creating_pos" || phase === "pos_done" ? (
    <StatusRow
      icon="check"
      label="Sucursal creada"
      sub={`ID: ${(storePosPhase as any).storeId ?? storeResult?.storeId}`}
    />
  ) : (
    <div className="space-y-2.5 p-3 rounded-lg border border-gray-100 bg-gray-50">
      <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/50">
        Sucursal
      </p>
      <div className="space-y-2">
        <div className="space-y-1">
          <Label className="text-xs">Nombre</Label>
          <p className="text-xs text-gray-800 font-medium px-1">{storeName}</p>
        </div>
        <div className="flex items-start gap-2 p-2 rounded-md border border-gray-200 bg-white">
          <MapPin className="h-3.5 w-3.5 mt-0.5 shrink-0 text-gray-400" />
          <div className="min-w-0">
            {hasAddress ? (
              <>
                <p className="text-xs text-gray-700 leading-snug">
                  {[location.addr_street, location.addr_number].filter(Boolean).join(" ")}
                </p>
                <p className="text-[11px] text-gray-400 leading-snug">
                  {[location.addr_city, location.addr_state, location.addr_country].filter(Boolean).join(", ")}
                </p>
              </>
            ) : (
              <p className="text-xs text-amber-600">
                Esta locación no tiene dirección. Agregá una antes de crear la sucursal.
              </p>
            )}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <Label className="text-xs">Provincia (MP)</Label>
            <select
              value={selectedState}
              onChange={(e) => onSetState(e.target.value)}
              className="w-full h-7 text-xs rounded-md border border-input bg-background px-2"
            >
              <option value="">Seleccionar...</option>
              {states.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Ciudad (MP)</Label>
            <select
              value={selectedCity}
              onChange={(e) => onSetCity(e.target.value)}
              className="w-full h-7 text-xs rounded-md border border-input bg-background px-2"
              disabled={!selectedState || cities.length === 0}
            >
              <option value="">Seleccionar...</option>
              {cities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
        </div>
      </div>
    </div>
  );

  const posSection = phase === "creating_pos" ? (
    <StatusRow icon="loading" label="Creando caja en MP..." />
  ) : phase === "pos_done" ? (
    <div className="space-y-2">
      <StatusRow icon="check" label="Caja creada" />
      {storePosPhase.phase === "pos_done" && storePosPhase.qrImageUrl && (
        <div className="flex justify-center p-3 bg-white border border-gray-100 rounded-lg">
          <img src={storePosPhase.qrImageUrl} alt="QR" className="w-28 h-28 object-contain" />
        </div>
      )}
    </div>
  ) : null;

  const canSubmit =
    hasExistingStore ||
    (phase === "form" && storeName.trim() && hasAddress && selectedState && selectedCity) ||
    phase === "store_done";

  const showButton = (phase === "form" || phase === "store_done") && !isRunning;

  return (
    <div className="space-y-3">
      {storeSection}
      {posSection}
      {error && <p className="text-xs text-destructive">{error}</p>}
      {showButton && (
        <Button
          onClick={onCreateStorePos}
          disabled={!canSubmit}
          className="w-full h-11 rounded-xl text-sm font-semibold bg-gray-900 hover:bg-gray-800 text-white transition-colors"
        >
          {hasExistingStore || phase === "store_done"
            ? "Registrar caja en Mercado Pago"
            : "Registrar sucursal y caja en Mercado Pago"}
        </Button>
      )}
    </div>
  );
};
