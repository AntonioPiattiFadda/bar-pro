/* eslint-disable @typescript-eslint/no-explicit-any */
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Plus, CheckCircle2 } from "lucide-react";
import { useState } from "react";
import { createTeamMemberSchema } from "@/validator/teamMembers";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { ZodIssue } from "zod";
import { ValidationErrorMessage } from "@/components/ui/validationErrorMessage";
import { createTeamMember } from "@/service/profiles";
import PasswordInfoPopover from "./PasswordInfoPopover";
import type { UserProfile } from "@/types/users";
import { emptyUser } from "@/constants/teamMembers";
import { ContractModal } from "./ContractModal";
import { ScheduleModal } from "./ScheduleModal";

type PostCreationStep = "confirm" | "contract" | "schedule" | "done";

interface CreatedMember {
  id: string;
  full_name: string;
}

export function AddTeamMemberBtn() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [postStep, setPostStep] = useState<PostCreationStep | null>(null);
  const [createdMember, setCreatedMember] = useState<CreatedMember | null>(null);

  const [zErrors, setZErrors] = useState<ZodIssue[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [formData, setFormData] = useState<UserProfile>(emptyUser);
  const [confirmPassword, setConfirmPassword] = useState("");

  const queryClient = useQueryClient();

  const resetAll = () => {
    setFormData(emptyUser);
    setConfirmPassword("");
    setZErrors([]);
    setPostStep(null);
    setCreatedMember(null);
    setErrorMessage(null);
  };

  const createTeamMemberMutation = useMutation({
    mutationFn: async (data: { formData: any }) => {
      return await createTeamMember(data.formData);
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["team-members"] });
      setCreatedMember({ id: result.userId, full_name: formData.full_name });
      setPostStep("confirm");
    },
    onError: (error: any) => {
      setErrorMessage(error.message);
      setTimeout(() => setErrorMessage(null), 3000);
    },
  });

  const handleSubmit = () => {
    const validation = createTeamMemberSchema.safeParse({
      ...formData,
      confirmPassword,
    });
    if (!validation.success) {
      setZErrors(validation.error.issues);
      setTimeout(() => setZErrors([]), 3000);
      return;
    }
    createTeamMemberMutation.mutate({ formData });
  };

  const handleClose = () => {
    setIsModalOpen(false);
    resetAll();
  };

  // Pantalla de confirmación post-creación
  if (postStep === "confirm") {
    return (
      <Dialog open={isModalOpen} onOpenChange={(v) => !v && handleClose()}>
        <DialogTrigger asChild>
          <Button className="bg-primary text-accent" variant="outline">
            <Plus className="mr-2 h-4 w-4" />
            Agregar
          </Button>
        </DialogTrigger>
        <DialogContent className="max-w-sm text-center">
          <div className="flex flex-col items-center gap-4 py-4">
            <CheckCircle2 className="h-12 w-12 text-green-500" />
            <div>
              <h3 className="text-lg font-semibold">Empleado creado</h3>
              <p className="text-sm text-muted-foreground mt-1">
                {formData.full_name} fue agregado al equipo.
              </p>
            </div>
            <div className="flex flex-col gap-2 w-full">
              <Button onClick={() => setPostStep("contract")} className="w-full">
                Configurar contrato
              </Button>
              <Button variant="outline" onClick={handleClose} className="w-full">
                Ir a la tabla
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  // Modal de contrato post-creación (reutiliza ContractModal pero sin memberId real aún)
  // En este punto el RPC ya corrió, buscamos el miembro por email en la tabla
  if (postStep === "contract" && createdMember) {
    return (
      <>
        <Dialog open={isModalOpen} onOpenChange={(v) => !v && handleClose()}>
          <DialogTrigger asChild>
            <Button className="bg-primary text-accent" variant="outline">
              <Plus className="mr-2 h-4 w-4" />
              Agregar
            </Button>
          </DialogTrigger>
        </Dialog>
        <ContractModal
          memberId={createdMember.id}
          memberName={createdMember.full_name}
          open
          onClose={() => setPostStep("schedule")}
          onSkip={() => handleClose()}
          nextLabel="Configurar horario"
        />
      </>
    );
  }

  if (postStep === "schedule" && createdMember) {
    return (
      <>
        <Dialog open={isModalOpen} onOpenChange={(v) => !v && handleClose()}>
          <DialogTrigger asChild>
            <Button className="bg-primary text-accent" variant="outline">
              <Plus className="mr-2 h-4 w-4" />
              Agregar
            </Button>
          </DialogTrigger>
        </Dialog>
        <ScheduleModal
          memberId={createdMember.id}
          memberName={createdMember.full_name}
          open
          onClose={handleClose}
        />
      </>
    );
  }

  // Form principal de creación
  return (
    <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
      <DialogTrigger asChild>
        <Button className="bg-primary text-accent" variant="outline">
          <Plus className="mr-2 h-4 w-4" />
          Agregar
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg overflow-y-auto max-h-[90vh]">
        <DialogHeader>
          <DialogTitle>Nuevo Miembro del equipo</DialogTitle>
          <DialogDescription>
            Completá la información de la cuenta del nuevo empleado.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 py-4 relative">
          {/* Full Name */}
          <div className="grid gap-2 relative">
            <Label htmlFor="full_name">Nombre Completo *</Label>
            <Input
              id="full_name"
              placeholder="Juan Pérez"
              className={`border ${zErrors?.find((e: any) => e.path.includes("full_name")) ? "border-red-500" : "border-gray-300"} rounded-md p-2`}
              value={formData.full_name}
              onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
            />
            <ValidationErrorMessage zErrors={zErrors} fieldName="full_name" />
          </div>

          {/* Email */}
          <div className="grid gap-2 relative">
            <Label htmlFor="email">Email *</Label>
            <Input
              id="email"
              type="email"
              placeholder="juan@ejemplo.com"
              className={`border ${zErrors?.find((e: any) => e.path.includes("email")) ? "border-red-500" : "border-gray-300"} rounded-md p-2`}
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
            />
            <ValidationErrorMessage zErrors={zErrors} fieldName="email" />
          </div>

          {/* Password */}
          <div className="grid gap-2 relative">
            <div className="flex gap-4">
              <Label htmlFor="password">Contraseña *</Label>
              <div className="w-5 h-5">
                <PasswordInfoPopover />
              </div>
            </div>
            <Input
              id="password"
              type="password"
              placeholder="Mínimo 6 caracteres"
              className={`border ${zErrors?.find((e: any) => e.path.includes("password")) ? "border-red-500" : "border-gray-300"} rounded-md p-2`}
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
            />
            <ValidationErrorMessage zErrors={zErrors} fieldName="password" />
          </div>

          {/* Confirm Password */}
          <div className="grid gap-2 relative">
            <Label htmlFor="confirmPassword">Confirmar contraseña *</Label>
            <Input
              id="confirmPassword"
              type="password"
              placeholder="Repetí la contraseña"
              className={`border ${zErrors?.find((e: any) => e.path.includes("confirmPassword")) ? "border-red-500" : "border-gray-300"} rounded-md p-2`}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
            <ValidationErrorMessage zErrors={zErrors} fieldName="confirmPassword" />
          </div>


          {/* Phone */}
          <div className="grid gap-2 relative">
            <Label htmlFor="phone">Teléfono (opcional)</Label>
            <Input
              id="phone"
              type="tel"
              placeholder="+54 9 11 1234-5678"
              className={`border ${zErrors?.find((e: any) => e.path.includes("phone")) ? "border-red-500" : "border-gray-300"} rounded-md p-2`}
              value={formData.phone || ""}
              onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
            />
            <ValidationErrorMessage zErrors={zErrors} fieldName="phone" />
          </div>

          {errorMessage && (
            <div className="mt-2 text-sm text-red-500 absolute -bottom-4">
              {errorMessage}
            </div>
          )}
        </div>

        <DialogFooter className="mt-4">
          <DialogClose asChild>
            <Button disabled={createTeamMemberMutation.isLoading} variant="outline" onClick={resetAll}>
              Cancelar
            </Button>
          </DialogClose>
          <Button disabled={createTeamMemberMutation.isLoading} onClick={handleSubmit}>
            {createTeamMemberMutation.isLoading ? "Creando..." : "Crear Miembro"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
