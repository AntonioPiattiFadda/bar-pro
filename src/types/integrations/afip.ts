export type AfipCondicionFiscal = "RESPONSABLE_INSCRIPTO" | "MONOTRIBUTISTA";
export type AfipEnvironment = "testing" | "production";

/** Fila en la tabla afip_credentials (sin campos encriptados — solo metadatos). */
export interface AfipCredentials {
  id: string;
  organization_id: string;
  cuit: string;
  punto_de_venta: number;
  condicion_fiscal: AfipCondicionFiscal;
  environment: AfipEnvironment;
  created_at: string;
  updated_at: string;
}

/** Parámetros para llamar al RPC upsert_afip_credentials. */
export interface AfipCredentialsInput {
  organization_id: string;
  cuit: string;
  certificate: string;
  private_key: string;
  punto_de_venta: number;
  condicion_fiscal: AfipCondicionFiscal;
  environment: AfipEnvironment;
}
