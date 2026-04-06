/** Shape del campo credentials_encrypted de integration_credentials, desencriptado via RPC get_mp_credential_secrets */
export interface MpCredentials {
  // Cuenta MP — siempre presente (nivel organización)
  access_token: string;
  user_id: string;
}

export interface MpQRItem {
  product_id: number;
  product_name: string;
  quantity: number;
  price: number;
  total_price: number;
}

export interface MpStore {
  id: string;
  name: string;
  external_id?: string;
  location?: { address_line?: string };
}

export interface MpPosItem {
  id: string;
  name: string;
  external_id?: string;
  store_id?: string;
  uuid?: string;
  qr?: { image?: string; template_image?: string; template_document?: string };
}

