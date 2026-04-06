import { supabase } from "./index";
import type { AfipCredentialsInput } from "@/types/integrations/afip";

/**
 * Guarda (o actualiza) las credenciales AFIP de una organización.
 * Llama al RPC upsert_afip_credentials que encripta certificado y clave privada,
 * y además actualiza organizations.afip_id con el CUIT.
 */
export const upsertAfipCredentials = async (input: AfipCredentialsInput): Promise<void> => {
  const { error } = await supabase.rpc("upsert_afip_credentials", {
    p_organization_id: input.organization_id,
    p_cuit: input.cuit,
    p_certificate: input.certificate,
    p_private_key: input.private_key,
    p_punto_de_venta: input.punto_de_venta,
    p_condicion_fiscal: input.condicion_fiscal,
    p_environment: input.environment,
  });

  if (error) throw new Error(error.message);
};
