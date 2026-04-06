import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { updateLocation } from "@/service/locations";
import { getLocationColors } from "@/service/locationColors";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Pencil, MapPin, Check } from "lucide-react";
import { toast } from "sonner";
import type { LocationNode } from "@/service/locations";
import GooglePlacesInput from "@/components/mapsApi/GooglePlacesInput";
import { canonicalToLocationRow, type CanonicalAddress } from "@/types/canonicalAddress";

interface Props {
  orgId: string;
  location: LocationNode;
}

export const EditLocationDialog = ({ orgId, location }: Props) => {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(location.name ?? "");
  const [type, setType] = useState<"STORE" | "STOCKROOM">(
    location.type as "STORE" | "STOCKROOM"
  );
  const [canonicalAddress, setCanonicalAddress] = useState<CanonicalAddress | null>(null);
  const [addressTouched, setAddressTouched] = useState(false);
  const [colorId, setColorId] = useState<number | null>(location.location_color_id ?? null);

  const queryClient = useQueryClient();

  const { data: colors = [], isLoading: colorsLoading, isError: colorsError } = useQuery({
    queryKey: ["location-colors"],
    queryFn: getLocationColors,
    staleTime: Infinity,
  });

  const updateLocationMutation = useMutation({
    mutationFn: () =>
      updateLocation(location.location_id, {
        name,
        type,
        location_color_id: colorId,
        ...(canonicalAddress ? canonicalToLocationRow(canonicalAddress) : {}),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["superadmin-org-tree", orgId] });
      queryClient.invalidateQueries({ queryKey: ["superadmin-orgs"] });
      toast.success("Locación actualizada");
      setOpen(false);
    },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    onError: (err: any) => toast.error(err.message),
  });

  const handleOpen = () => {
    setName(location.name ?? "");
    setType(location.type as "STORE" | "STOCKROOM");
    setCanonicalAddress(null);
    setAddressTouched(false);
    setColorId(location.location_color_id ?? null);
    setOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    updateLocationMutation.mutate();
  };

  // La dirección existente se muestra como addr_raw si no se seleccionó una nueva
  const currentAddressString = canonicalAddress?.raw ?? location.addr_raw ?? "";

  return (
    <>
      <button
        onClick={handleOpen}
        className="flex items-center justify-center w-6 h-6 rounded-md opacity-0 group-hover:opacity-100 transition-all duration-150 bg-gray-100 hover:bg-gray-200 text-gray-500 hover:text-gray-700"
        title="Editar locación"
      >
        <Pencil className="h-3 w-3" />
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-gray-900">
              <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-[#1e3a8a]/10">
                <MapPin className="h-4 w-4 text-[#1e3a8a]" />
              </div>
              Editar Locación
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4 mt-1">
            <div className="space-y-1.5">
              <Label htmlFor="edit-loc-name">Nombre</Label>
              <Input
                id="edit-loc-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoFocus
              />
            </div>

            <div className="space-y-1.5">
              <Label>Tipo</Label>
              <div className="flex gap-2">
                {(["STORE", "STOCKROOM"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setType(t)}
                    className={`flex-1 py-2 rounded-lg text-xs font-semibold border transition-all duration-150 ${type === t
                      ? "bg-[#1e3a8a] text-white border-[#1e3a8a]"
                      : "bg-gray-50 text-gray-500 border-gray-200 hover:border-gray-300"
                      }`}
                  >
                    {t === "STORE" ? "Tienda" : "Depósito"}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-loc-address">Dirección</Label>
              <GooglePlacesInput
                open={open}
                currentStringAddress={currentAddressString}
                onChangeAddress={(addr) => {
                  setAddressTouched(true);
                  setCanonicalAddress(addr);
                }}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Color</Label>
              {colorsLoading && <p className="text-xs text-gray-400">Cargando colores…</p>}
              {colorsError && <p className="text-xs text-red-400">Error al cargar colores</p>}
              {!colorsLoading && !colorsError && (
                <div className="flex flex-wrap gap-2">
                  {colors.map((c) => (
                    <button
                      key={c.location_color_id}
                      type="button"
                      onClick={() =>
                        setColorId(
                          colorId === c.location_color_id ? null : c.location_color_id
                        )
                      }
                      className="relative w-6 h-6 rounded-full border-2 border-transparent transition-all duration-150 hover:scale-110 focus:outline-none"
                      style={{
                        backgroundColor: c.location_color,
                        borderColor:
                          colorId === c.location_color_id ? c.location_color : "transparent",
                        boxShadow:
                          colorId === c.location_color_id
                            ? `0 0 0 2px white, 0 0 0 4px ${c.location_color}`
                            : undefined,
                      }}
                      title={c.location_color}
                    >
                      {colorId === c.location_color_id && (
                        <Check className="h-3 w-3 text-white absolute inset-0 m-auto" strokeWidth={3} />
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setOpen(false)}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={updateLocationMutation.isLoading || !name.trim() || (addressTouched && !canonicalAddress)}
                className="bg-[#1e3a8a] hover:bg-[#1e40af] text-white"
              >
                {updateLocationMutation.isLoading ? "Guardando…" : "Guardar cambios"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
};
