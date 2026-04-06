export type BiometricType = "FINGERPRINT" | "CARD" | "FACE";

export interface EmployeeBiometric {
  id: string;
  user_id: string;
  biometric_type: BiometricType;
  biometric_data: string | null;
  is_active: boolean;
  created_at: string;
}
