import type { LocationAddress } from "./canonicalAddress";

export type Location = LocationAddress & {
  location_id: number
  created_at: string
  updated_at: string | null
  deleted_at: string | null
  type: string
  name: string | null
  organization_id: string | null
  location_color_id: number | null
  mp_store_id: string | null
  mp_store_external_id: string | null
  mp_credential_id: number | null
}
