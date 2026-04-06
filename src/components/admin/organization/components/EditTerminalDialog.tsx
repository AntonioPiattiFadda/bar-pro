import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { updateTerminal } from "@/service/terminals";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Pencil, Monitor, Shield, AlertTriangle } from "lucide-react";
import { InfoTooltip } from "@/components/ui/InfoTooltip";
import { toast } from "sonner";
import type { TerminalNode } from "@/service/terminals";

interface Props {
  orgId: string;
  terminal: TerminalNode;
  currentMaster: TerminalNode | undefined;
}

export const EditTerminalDialog = ({ orgId, terminal, currentMaster }: Props) => {
  const [open, setOpen] = useState(false);
  const [confirmMasterOpen, setConfirmMasterOpen] = useState(false);
  const [name, setName] = useState(terminal.name);
  const [isMaster, setIsMaster] = useState(terminal.is_master);

  const otherIsMaster = currentMaster && currentMaster.terminal_id !== terminal.terminal_id;

  const queryClient = useQueryClient();

  const updateTerminalMutation = useMutation({
    mutationFn: () =>
      updateTerminal(
        terminal.terminal_id,
        { name, is_master: isMaster },
        currentMaster?.terminal_id
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["superadmin-org-tree", orgId] });
      const masterSwitched = isMaster && otherIsMaster;
      if (masterSwitched) {
        toast.success(
          `"${name}" es ahora la caja master. Se quitó el rol a "${currentMaster?.name}".`,
          { duration: 5000 }
        );
      } else {
        toast.success("Caja actualizada");
      }
      setOpen(false);
      setConfirmMasterOpen(false);
    },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    onError: (err: any) => toast.error(err.message),
  });

  const handleOpen = () => {
    setName(terminal.name);
    setIsMaster(terminal.is_master);
    setOpen(true);
  };

  const handleMasterToggle = () => {
    if (!isMaster && otherIsMaster) {
      setConfirmMasterOpen(true);
    } else {
      setIsMaster((v) => !v);
    }
  };

  const handleConfirmMasterSwitch = () => {
    setIsMaster(true);
    setConfirmMasterOpen(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    updateTerminalMutation.mutate();
  };

  return (
    <>
      {/* Edit button — visible on group hover */}
      <button
        onClick={handleOpen}
        className="absolute -top-1.5 -right-1.5 flex items-center justify-center w-5 h-5 rounded-md opacity-0 group-hover:opacity-100 transition-all duration-150 bg-white border border-gray-200 text-gray-400 hover:text-gray-600 hover:border-gray-300 shadow-sm"
        title="Editar caja"
      >
        <Pencil className="h-2.5 w-2.5" />
      </button>

      {/* ── Confirm master switch dialog ── */}
      <Dialog open={confirmMasterOpen} onOpenChange={setConfirmMasterOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-amber-700">
              <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-amber-50 border border-amber-200">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
              </div>
              Cambio de caja master
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div className="rounded-lg px-4 py-3 text-sm leading-relaxed bg-amber-50 border border-amber-200 text-amber-900">
              <p>
                La caja{" "}
                <span className="font-semibold">&ldquo;{currentMaster?.name}&rdquo;</span>{" "}
                es actualmente la madre de esta locación.
              </p>
              <p className="mt-2">
                Al continuar, se deshabilitará su rol de master y{" "}
                <span className="font-semibold">&ldquo;{terminal.name}&rdquo;</span>{" "}
                pasará a ser la nueva caja master.
              </p>
              <p className="mt-2 text-amber-700/70 text-xs">
                Solo puede existir una caja master por locación.
              </p>
            </div>

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setConfirmMasterOpen(false)}
              >
                Cancelar
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={handleConfirmMasterSwitch}
                className="bg-amber-500 hover:bg-amber-600 text-white"
              >
                Sí, cambiar master
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ── Main edit dialog ── */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-gray-900">
              <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-amber-50 border border-amber-200">
                <Monitor className="h-4 w-4 text-amber-600" />
              </div>
              Editar Caja
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4 mt-1">
            <div className="space-y-1.5">
              <Label htmlFor="edit-term-name">Nombre</Label>
              <Input
                id="edit-term-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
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
                onClick={handleMasterToggle}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg border transition-all duration-150 cursor-pointer ${isMaster
                  ? "bg-amber-50 border-amber-300"
                  : "bg-gray-50 border-gray-200 hover:border-gray-300"
                  }`}
              >
                <div className="flex items-center gap-2">
                  <Shield className={`h-4 w-4 ${isMaster ? "text-amber-500" : "text-gray-400"}`} />
                  <span className={`text-sm font-medium ${isMaster ? "text-amber-700" : "text-gray-600"}`}>
                    {isMaster ? "Caja master" : "Caja secundaria"}
                  </span>
                </div>
                <div className={`w-4 h-4 rounded-md border flex items-center justify-center ${isMaster ? "bg-amber-400 border-amber-400" : "bg-white border-gray-300"
                  }`}>
                  {isMaster && <div className="w-2 h-2 rounded-sm bg-white" />}
                </div>
              </button>

              {isMaster && otherIsMaster && (
                <p className="text-[11px] text-amber-600 flex items-center gap-1.5">
                  <AlertTriangle className="h-3 w-3 shrink-0" />
                  Se deshabilitará &ldquo;{currentMaster?.name}&rdquo; como master al guardar.
                </p>
              )}
            </div>

            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>
                Cancelar
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={updateTerminalMutation.isLoading || !name.trim()}
                className="bg-[#1e3a8a] hover:bg-[#1e40af] text-white"
              >
                {updateTerminalMutation.isLoading ? "Guardando…" : "Guardar cambios"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
};
