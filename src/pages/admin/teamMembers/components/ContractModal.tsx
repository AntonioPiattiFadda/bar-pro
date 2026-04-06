import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getEmployeeDetails, upsertEmployeeDetails } from "@/service/profiles";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";

interface ContractModalProps {
  memberId: string;
  memberName: string;
  open: boolean;
  onClose: () => void;
  // Props opcionales para el flujo post-creación
  onSkip?: () => void;
  nextLabel?: string;
}

interface ContractForm {
  job_position: string;
  contract_start: string;
  contract_end: string;
}

const emptyForm: ContractForm = {
  job_position: "",
  contract_start: "",
  contract_end: "",
};

export const ContractModal = ({ memberId, memberName, open, onClose, onSkip, nextLabel }: ContractModalProps) => {
  const [form, setForm] = useState<ContractForm>(emptyForm);
  const queryClient = useQueryClient();

  const { data: details, isLoading } = useQuery({
    queryKey: ["employee-details", memberId],
    queryFn: () => getEmployeeDetails(memberId),
    enabled: open && !!memberId,
  });

  useEffect(() => {
    if (details) {
      setForm({
        job_position: details.job_position ?? "",
        contract_start: details.contract_start ?? "",
        contract_end: details.contract_end ?? "",
      });
    } else {
      setForm(emptyForm);
    }
  }, [details]);

  const mutation = useMutation({
    mutationFn: () =>
      upsertEmployeeDetails(memberId, {
        job_position: form.job_position || null,
        contract_start: form.contract_start || null,
        contract_end: form.contract_end || null,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["team-members"] });
      queryClient.invalidateQueries({ queryKey: ["employee-details", memberId] });
      toast("Contrato actualizado");
      onClose();
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Contrato — {memberName}</DialogTitle>
          <DialogDescription>
            Cargo y fechas de contrato del empleado.
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="h-32 animate-pulse rounded-md bg-muted" />
        ) : (
          <div className="grid gap-4 py-2">
            <div className="grid gap-2">
              <Label htmlFor="job_position">Cargo</Label>
              <Input
                id="job_position"
                placeholder="Cajero, Encargado..."
                value={form.job_position}
                onChange={(e) => setForm({ ...form, job_position: e.target.value })}
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="contract_start">Inicio de contrato</Label>
              <Input
                id="contract_start"
                type="date"
                value={form.contract_start}
                onChange={(e) => setForm({ ...form, contract_start: e.target.value })}
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="contract_end">Fin de contrato (opcional)</Label>
              <Input
                id="contract_end"
                type="date"
                value={form.contract_end}
                onChange={(e) => setForm({ ...form, contract_end: e.target.value })}
              />
            </div>
          </div>
        )}

        <DialogFooter>
          {onSkip ? (
            <Button variant="outline" onClick={onSkip} disabled={mutation.isLoading}>
              Ir a la tabla
            </Button>
          ) : (
            <DialogClose asChild>
              <Button variant="outline" disabled={mutation.isLoading}>
                Cancelar
              </Button>
            </DialogClose>
          )}
          <Button onClick={() => mutation.mutate()} disabled={mutation.isLoading || isLoading}>
            {mutation.isLoading ? "Guardando..." : nextLabel ?? "Guardar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
