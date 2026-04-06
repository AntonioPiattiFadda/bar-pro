import { supabase } from "./index";
import type { Organization } from "@/types/organizations";
import type { Location } from "@/types/locations";
import type { UserProfile } from "@/types/users";
import type { LocationNode } from "./locations";

export type OrgWithLocationCount = Organization & {
  locations: { count: number }[];
};

export type OrgDetail = Organization & {
  locations: Location[];
};

export type OrgUser = Pick<UserProfile, "id" | "full_name" | "email" | "role">;

export type OrgTree = Organization & {
  locations: LocationNode[];
  users: OrgUser[];
};

export const getOrganizationsWithLocationCount =
  async (): Promise<OrgWithLocationCount[]> => {
    const { data, error } = await supabase
      .from("organizations")
      .select(
        `
        organization_id,
        organization_name,
        max_terminals,
        created_at,
        locations(count)
      `
      )
      .is("deleted_at", null)
      .is("locations.deleted_at", null);

    if (error) throw new Error(error.message);

    return (data as OrgWithLocationCount[]) ?? [];
  };

export const getOrgById = async (orgId: string): Promise<OrgDetail> => {
  const { data, error } = await supabase
    .from("organizations")
    .select(
      `
      organization_id,
      organization_name,
      max_terminals,
      created_at,
      locations(
        location_id,
        name,
        type,
        addr_raw,
        created_at,
        deleted_at
      )
    `
    )
    .eq("organization_id", orgId)
    .is("deleted_at", null)
    .is("locations.deleted_at", null)
    .single();

  if (error) throw new Error(error.message);

  return data as OrgDetail;
};

export const getOrgTree = async (orgId: string): Promise<OrgTree> => {
  const { data, error } = await supabase
    .from("organizations")
    .select(
      `
      organization_id,
      organization_name,
      max_terminals,
      created_at,
      afip_id,
      locations(
        location_id,
        name,
        type,
        addr_raw,
        addr_street,
        addr_number,
        addr_city,
        addr_state,
        addr_postal_code,
        addr_neighborhood,
        addr_country,
        lat,
        lng,
        created_at,
        deleted_at,
        updated_at,
        location_color_id,
        location_colors(location_color),
        mp_store_id,
        mp_store_external_id,
        mp_credential_id,
        terminals(
          terminal_id,
          name,
          is_master,
          deleted_at,
          organization_id,
          created_at,
          updated_at,
          location_id,
          mp_point_device_id,
          mp_pos_id,
          mp_pos_external_id,
          mp_qr_uuid,
          mp_qr_image_url
        )
      ),
      users(
        id,
        full_name,
        email,
        role,
        deleted_at
      )
    `
    )
    .eq("organization_id", orgId)
    .is("deleted_at", null)
    .is("locations.deleted_at", null)
    .is("locations.terminals.deleted_at", null)
    .is("users.deleted_at", null)
    .single();

  if (error) throw new Error(error.message);

  const typedData = data as unknown as {
    organization_id: string;
    organization_name: string;
    max_terminals: number;
    created_at: string;
    afip_id: string | null;
    locations: Array<{
      location_id: string;
      name: string;
      type: string;
      addr_raw: string;
      addr_street: string;
      addr_number: string;
      addr_city: string;
      addr_state: string;
      addr_postal_code: string;
      addr_neighborhood: string;
      addr_country: string;
      lat: number;
      lng: number;
      created_at: string;
      deleted_at: string | null;
      updated_at: string;
      location_color_id: string | null;
      location_colors: { location_color: string } | null;
      mp_store_id: string | null;
      mp_store_external_id: string | null;
      mp_credential_id: number | null;
      terminals: Array<{
        terminal_id: string;
        name: string;
        is_master: boolean;
        deleted_at: string | null;
        organization_id: string;
        created_at: string;
        updated_at: string;
        location_id: string;
        mp_point_device_id: string | null;
        mp_pos_id: string | null;
        mp_pos_external_id: string | null;
        mp_qr_uuid: string | null;
        mp_qr_image_url: string | null;
      }>;
    }>;
    users: Array<{
      id: string;
      full_name: string;
      email: string;
      role: string;
      deleted_at: string | null;
    }>;
  };

  return {
    organization_id: Number(typedData.organization_id),
    organization_name: typedData.organization_name,
    max_terminals: typedData.max_terminals,
    created_at: typedData.created_at,
    afip_id: typedData.afip_id,
    locations: typedData.locations.map((location) => ({
      location_id: Number(location.location_id),
      name: location.name,
      type: location.type,
      addr_raw: location.addr_raw,
      addr_street: location.addr_street,
      addr_number: location.addr_number,
      addr_city: location.addr_city,
      addr_state: location.addr_state,
      addr_postal_code: location.addr_postal_code,
      addr_neighborhood: location.addr_neighborhood,
      addr_country: location.addr_country,
      lat: location.lat,
      lng: location.lng,
      created_at: location.created_at,
      deleted_at: location.deleted_at,
      updated_at: location.updated_at ?? null,
      location_color_id: location.location_color_id,
      location_colors: location.location_colors ?? null,
      mp_store_id: location.mp_store_id,
      mp_store_external_id: location.mp_store_external_id,
      mp_credential_id: location.mp_credential_id,
      organization_id: orgId,
      terminals: location.terminals.map((terminal) => ({
        ...terminal,
        terminal_id: Number(terminal.terminal_id),
        organization_id: terminal.organization_id,
        location_id: Number(terminal.location_id),
      })),
    })),
    users: typedData.users.filter((user) => !user.deleted_at),
  } as OrgTree;
};
