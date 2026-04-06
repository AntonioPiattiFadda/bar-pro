import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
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
import {
  createEmployeeSchedule,
  deleteEmployeeSchedule,
  getEmployeeSchedules,
} from "@/service/profiles";
import type { EmployeeSchedule } from "@/types/employeeSchedule";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

const DAYS = [
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
  "Domingo",
];

interface ScheduleModalProps {
  memberId: string;
  memberName: string;
  open: boolean;
  onClose: () => void;
}

interface ScheduleForm {
  day_of_week: string;
  start_time: string;
  end_time: string;
}

const emptyForm: ScheduleForm = { day_of_week: "", start_time: "", end_time: "" };

export const ScheduleModal = ({ memberId, memberName, open, onClose }: ScheduleModalProps) => {
  const [form, setForm] = useState<ScheduleForm>(emptyForm);
  const queryClient = useQueryClient();

  const { data: schedules = [], isLoading } = useQuery({
    queryKey: ["employee-schedules", memberId],
    queryFn: () => getEmployeeSchedules(memberId),
    enabled: open && !!memberId,
  });

  const addMutation = useMutation({
    mutationFn: () =>
      createEmployeeSchedule(memberId, {
        day_of_week: Number(form.day_of_week),
        start_time: form.start_time,
        end_time: form.end_time,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["employee-schedules", memberId] });
      queryClient.invalidateQueries({ queryKey: ["team-members"] });
      setForm(emptyForm);
      toast("Turno agregado");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteEmployeeSchedule(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["employee-schedules", memberId] });
      queryClient.invalidateQueries({ queryKey: ["team-members"] });
      toast("Turno eliminado");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const grouped = DAYS.map((day, i) => ({
    day,
    index: i,
    slots: schedules.filter((s: EmployeeSchedule) => s.day_of_week === i),
  })).filter((d) => d.slots.length > 0);

  const canAdd = form.day_of_week !== "" && form.start_time && form.end_time;

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Horario — {memberName}</DialogTitle>
          <DialogDescription>Turnos activos del empleado.</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Turnos existentes */}
          {isLoading ? (
            <div className="h-20 animate-pulse rounded-md bg-muted" />
          ) : grouped.length === 0 ? (
            <p className="text-sm text-muted-foreground">Sin turnos cargados.</p>
          ) : (
            <div className="space-y-2">
              {grouped.map(({ day, slots }) => (
                <div key={day}>
                  <p className="text-xs font-semibold text-muted-foreground uppercase mb-1">
                    {day}
                  </p>
                  {slots.map((slot: EmployeeSchedule) => (
                    <div
                      key={slot.id}
                      className="flex items-center justify-between rounded-md border px-3 py-1.5 text-sm"
                    >
                      <span>
                        {slot.start_time.slice(0, 5)} – {slot.end_time.slice(0, 5)}
                      </span>
                      <button
                        onClick={() => deleteMutation.mutate(slot.id)}
                        disabled={deleteMutation.isLoading}
                        className="text-muted-foreground hover:text-destructive transition-colors"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}

          {/* Agregar turno */}
          <div className="border-t pt-4 grid gap-3">
            <p className="text-sm font-medium">Agregar turno</p>

            <div className="grid gap-1.5">
              <Label>Día</Label>
              <Select
                value={form.day_of_week}
                onValueChange={(v) => setForm({ ...form, day_of_week: v })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Seleccionar día" />
                </SelectTrigger>
                <SelectContent>
                  {DAYS.map((day, i) => (
                    <SelectItem key={i} value={String(i)}>
                      {day}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label>Desde</Label>
                <Input
                  type="time"
                  value={form.start_time}
                  onChange={(e) => setForm({ ...form, start_time: e.target.value })}
                />
              </div>
              <div className="grid gap-1.5">
                <Label>Hasta</Label>
                <Input
                  type="time"
                  value={form.end_time}
                  onChange={(e) => setForm({ ...form, end_time: e.target.value })}
                />
              </div>
            </div>

            <Button
              onClick={() => addMutation.mutate()}
              disabled={!canAdd || addMutation.isLoading}
              className="w-full"
            >
              {addMutation.isLoading ? "Agregando..." : "Agregar turno"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
