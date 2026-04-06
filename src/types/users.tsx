import type { Address } from "./shared";
import type { EmployeeDetails } from "./employeeDetails";

export interface UserProfile {
  id: string;
  email: string;
  password: string;
  full_name: string;
  role: string;
  phone: string | null;
  address: Address | null;
  is_verified: boolean;
  organization_id?: string;

  short_code: number | null;

  // Presentes cuando se hace JOIN (arrays por comportamiento de Supabase)
  employee_details?: EmployeeDetails[] | null;
  employee_schedules?: { id: string }[] | null;
  employee_biometrics?: { id: string }[] | null;

  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}