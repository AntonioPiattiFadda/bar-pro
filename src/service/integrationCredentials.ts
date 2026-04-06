import type { IntegrationCredential, IntegrationProvider } from "@/types/integrations/integrationCredentials";
import type { MpCredentials } from "@/types/integrations/mercadoPago/mercadoPago";
import { supabase } from "./index";

/** Lista todas las credentials de una location (sin datos encriptados). */
export const getCredentialsByLocation = async (
  locationId: number
): Promise<IntegrationCredential[]> => {
  const { data, error } = await supabase
    .from("integration_credentials")
    .select("credential_id, organization_id, location_id, provider, is_active, created_at, updated_at")
    .eq("location_id", locationId)
    .eq("is_active", true)
    .order("created_at", { ascending: true });

  if (error) throw new Error(error.message);
  return (data as IntegrationCredential[]) ?? [];
};

/** Devuelve el access_token y user_id desencriptados de una credential específica. */
export const getMpCredentialSecrets = async (
  credentialId: number
): Promise<MpCredentials | null> => {
  const { data, error } = await supabase.rpc("get_mp_credential_secrets", {
    p_credential_id: credentialId,
  });

  if (error) throw new Error(error.message);
  const row = Array.isArray(data) ? data[0] : data;
  if (!row?.access_token || !row?.user_id) return null;
  return { access_token: row.access_token, user_id: row.user_id };
};

/** Crea o actualiza una integration credential de una location. */
export const upsertIntegrationCredential = async (params: {
  organizationId: string;
  locationId: number;
  provider: IntegrationProvider;
  accessToken: string;
  userId: string;
  credentialId?: number;
}): Promise<number> => {
  const { data, error } = await supabase.rpc("upsert_integration_credential", {
    p_organization_id: params.organizationId,
    p_location_id: params.locationId,
    p_provider: params.provider,
    p_credentials: { access_token: params.accessToken, user_id: params.userId },
    p_credential_id: params.credentialId ?? null,
  });

  if (error) throw new Error(error.message);
  return data as number;
};

/** Trae el primer access_token de MERCADOPAGO de la org (para debug / MpContainer). */
export const getMpIntegrationCredentials = async (
  organizationId: string
): Promise<{ access_token: string; user_id: string } | null> => {
  const { data, error } = await supabase
    .from("integration_credentials")
    .select("credential_id")
    .eq("organization_id", organizationId)
    .eq("provider", "MERCADOPAGO")
    .eq("is_active", true)
    .order("created_at", { ascending: true })
    .limit(1)
    .single();

  if (error || !data) return null;
  return getMpCredentialSecrets(data.credential_id);
};

/** Desactiva (soft delete) una credential. */
export const deactivateIntegrationCredential = async (
  credentialId: number
): Promise<void> => {
  const { error } = await supabase
    .from("integration_credentials")
    .update({ is_active: false, updated_at: new Date().toISOString() })
    .eq("credential_id", credentialId);

  if (error) throw new Error(error.message);
};
