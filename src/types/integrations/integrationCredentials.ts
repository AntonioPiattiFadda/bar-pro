export type IntegrationProvider = "MERCADOPAGO" | "AFIP";
export interface IntegrationCredential {
  credential_id: number;
  organization_id: string;
  location_id: number | null;
  provider: IntegrationProvider;
  is_active: boolean;
  created_at: string;
  updated_at: string | null;
}
