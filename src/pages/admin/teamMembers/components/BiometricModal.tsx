import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  createEmployeeBiometric,
  getEmployeeBiometrics,
  toggleEmployeeBiometric,
} from "@/service/profiles";
import type { BiometricType, EmployeeBiometric } from "@/types/employeeBiometric";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

const BIOMETRIC_LABELS: Record<BiometricType, string> = {
  FINGERPRINT: "Huella dactilar",
  CARD: "Tarjeta",
  FACE: "Reconocimiento facial",
};

const ALL_TYPES: BiometricType[] = ["FINGERPRINT", "CARD", "FACE"];

interface BiometricModalProps {
  memberId: string;
  memberName: string;
  open: boolean;
  onClose: () => void;
}

export const BiometricModal = ({ memberId, memberName, open, onClose }: BiometricModalProps) => {
  const [selectedType, setSelectedType] = useState<string>("");
  const queryClient = useQueryClient();

  const { data: biometrics = [], isLoading } = useQuery({
    queryKey: ["employee-biometrics", memberId],
    queryFn: () => getEmployeeBiometrics(memberId),
    enabled: open && !!memberId,
  });

  const addMutation = useMutation({
    mutationFn: () => createEmployeeBiometric(memberId, selectedType),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["employee-biometrics", memberId] });
      queryClient.invalidateQueries({ queryKey: ["team-members"] });
      setSelectedType("");
      toast("Método biométrico agregado");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      toggleEmployeeBiometric(id, isActive),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["employee-biometrics", memberId] });
      queryClient.invalidateQueries({ queryKey: ["team-members"] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const registeredTypes = biometrics.map((b: EmployeeBiometric) => b.biometric_type);
  const availableTypes = ALL_TYPES.filter((t) => !registeredTypes.includes(t));

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Biometría — {memberName}</DialogTitle>
          <DialogDescription>Métodos de identificación del empleado.</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Métodos registrados */}
          {isLoading ? (
            <div className="h-20 animate-pulse rounded-md bg-muted" />
          ) : biometrics.length === 0 ? (
            <p className="text-sm text-muted-foreground">Sin métodos registrados.</p>
          ) : (
            <div className="space-y-2">
              {biometrics.map((b: EmployeeBiometric) => (
                <div
                  key={b.id}
                  className="flex items-center justify-between rounded-md border px-3 py-2"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-xs font-medium ${b.is_active ? "text-green-600" : "text-muted-foreground"}`}
                    >
                      {b.is_active ? "●" : "○"}
                    </span>
                    <span className="text-sm">{BIOMETRIC_LABELS[b.biometric_type]}</span>
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={toggleMutation.isLoading}
                    onClick={() =>
                      toggleMutation.mutate({ id: b.id, isActive: !b.is_active })
                    }
                  >
                    {b.is_active ? "Desactivar" : "Activar"}
                  </Button>
                </div>
              ))}
            </div>
          )}

          {/* Agregar método */}
          {availableTypes.length > 0 && (
            <div className="border-t pt-4 grid gap-3">
              <p className="text-sm font-medium">Agregar método</p>
              <Select value={selectedType} onValueChange={setSelectedType}>
                <SelectTrigger>
                  <SelectValue placeholder="Seleccionar tipo" />
                </SelectTrigger>
                <SelectContent>
                  {availableTypes.map((type) => (
                    <SelectItem key={type} value={type}>
                      {BIOMETRIC_LABELS[type]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                onClick={() => addMutation.mutate()}
                disabled={!selectedType || addMutation.isLoading}
                className="w-full"
              >
                {addMutation.isLoading ? "Agregando..." : "Agregar"}
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
