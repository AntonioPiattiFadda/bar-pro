import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createTerminalForLocation } from "@/service/terminals";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Plus, Monitor, Shield } from "lucide-react";
import { InfoTooltip } from "@/components/ui/InfoTooltip";
import { toast } from "sonner";

interface Props {
  orgId: string;
  locationId: number;
  locationName: string;
  hasMaster: boolean;
  trigger?: React.ReactNode;
}

export const AddTerminalDialog = ({ orgId, locationId, locationName, hasMaster, trigger }: Props) => {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [isMaster, setIsMaster] = useState(!hasMaster);

  const queryClient = useQueryClient();

  const createTerminalMutation = useMutation({
    mutationFn: () => createTerminalForLocation(orgId, locationId, name, isMaster),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["superadmin-org-tree", orgId] });
      toast.success("Caja creada");
      setOpen(false);
      setName("");
      setIsMaster(!hasMaster);
    },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    onError: (err: any) => toast.error(err.message),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    createTerminalMutation.mutate();
  };

  return (
    <>
      <div onClick={() => setOpen(true)}>
        {trigger ?? (
          <button
            title="Agregar caja"
            className="flex items-center justify-center w-6 h-6 rounded-md bg-amber-50 border border-amber-200 text-amber-600 hover:bg-amber-100 transition-colors"
          >
            <Plus className="h-3 w-3" />
          </button>
        )}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-gray-900">
              <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-amber-50 border border-amber-200">
                <Monitor className="h-4 w-4 text-amber-600" />
              </div>
              Nueva Caja
            </DialogTitle>
          </DialogHeader>

          {/* Location context badge */}
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-gray-100 border border-gray-200 w-fit">
            <div className="h-1.5 w-1.5 rounded-full bg-gray-400" />
            <span className="text-[11px] font-medium text-gray-500">{locationName}</span>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="term-name">Nombre</Label>
              <Input
                id="term-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="ej. Caja 1"
                autoFocus
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center gap-1">
                <Label>Rol</Label>
                <InfoTooltip message="Caja principal de la ubicación. Solo puede haber una por ubicación y es la responsable de sincronizar datos." />
              </div>
              <button
                type="button"
                onClick={() => !hasMaster && setIsMaster((v) => !v)}
                disabled={hasMaster && !isMaster}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg border transition-all duration-150 ${isMaster
                  ? "bg-amber-50 border-amber-300 text-amber-700"
                  : "bg-gray-50 border-gray-200 text-gray-500"
                  } ${hasMaster && !isMaster ? "opacity-50 cursor-not-allowed" : "cursor-pointer hover:border-gray-300"}`}
              >
                <div className="flex items-center gap-2">
                  <Shield className={`h-4 w-4 ${isMaster ? "text-amber-500" : "text-gray-400"}`} />
                  <span className="text-sm font-medium">
                    {isMaster ? "Caja master" : "Caja secundaria"}
                  </span>
                </div>
                <div className={`w-4 h-4 rounded-md border flex items-center justify-center ${isMaster
                  ? "bg-amber-400 border-amber-400"
                  : "bg-white border-gray-300"
                  }`}>
                  {isMaster && <div className="w-2 h-2 rounded-sm bg-white" />}
                </div>
              </button>
              {hasMaster && (
                <p className="text-[11px] text-muted-foreground">
                  Esta locación ya tiene caja master.
                </p>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>
                Cancelar
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={createTerminalMutation.isLoading || !name.trim()}
                className="bg-[#1e3a8a] hover:bg-[#1e40af] text-white"
              >
                {createTerminalMutation.isLoading ? "Creando…" : "Crear caja"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
};
