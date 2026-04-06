import { z } from "zod";

export const createTeamMemberSchema = z
  .object({
    email: z.string().min(1, "El email es requerido"),
    password: z.string().min(6, "La contraseña debe tener al menos 6 caracteres"),
    confirmPassword: z.string().min(1, "Confirmá la contraseña"),
    role: z.string().optional(),
    full_name: z.string().min(1, "El nombre es requerido"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Las contraseñas no coinciden",
    path: ["confirmPassword"],
  });

export const editTeamMemberSchema = z.object({
  role: z.string().min(1, "El rol es requerido"),
  full_name: z.string().min(1, "El nombre es requerido"),
});

export const employeeDetailsSchema = z.object({
  job_position: z.string().optional().or(z.literal("")),
  contract_start: z.string().optional().or(z.literal("")),
  contract_end: z.string().optional().or(z.literal("")),
});

export const employeeScheduleSchema = z.object({
  day_of_week: z.number().min(0).max(6),
  start_time: z.string().min(1, "La hora de inicio es requerida"),
  end_time: z.string().min(1, "La hora de fin es requerida"),
  effective_from: z.string().min(1, "La fecha de inicio es requerida"),
  effective_to: z.string().nullable().optional(),
});

export const employeeBiometricSchema = z.object({
  biometric_type: z.enum(["FINGERPRINT", "CARD", "FACE"]),
  is_active: z.boolean().default(true),
});

export type CreateTeamMemberInput = z.infer<typeof createTeamMemberSchema>;
export type EditTeamMemberInput = z.infer<typeof editTeamMemberSchema>;
export type EmployeeDetailsInput = z.infer<typeof employeeDetailsSchema>;
export type EmployeeScheduleInput = z.infer<typeof employeeScheduleSchema>;
export type EmployeeBiometricInput = z.infer<typeof employeeBiometricSchema>;
