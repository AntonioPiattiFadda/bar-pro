import { supabase } from ".";
import { getOrganizationId } from "./profiles";
import type { Location } from "@/types/locations";
import type { LocationAddress } from "@/types/canonicalAddress";
import type { TerminalNode } from "./terminals";

export type LocationNode = Location & {
  terminals: TerminalNode[];
  location_colors: { location_color: string } | null;
};

/* eslint-disable @typescript-eslint/no-explicit-any */
export const createLocation = async (formData: any) => {
    const organizationId = await getOrganizationId();

    const formattedLocation = {
        ...formData,
        organization_id: organizationId,
    };

    const { data, error } = await supabase
        .from("locations")
        .insert(formattedLocation)
        .select()
        .single();

    if (error) {
        throw new Error(error.message);
    }

    return { data };
};

export const getLocations = async () => {
    const organizationId = await getOrganizationId();

    const { data: locations, error } = await supabase
        .from("locations")
        .select("*, location_colors(location_color)")
        .eq("organization_id", organizationId)
        .is("deleted_at", null)
        .order("name", { ascending: true });

    if (error) {
        throw new Error(error.message);
    }

    return { locations };
};

// export const getLocationById = async (locationId: string | number) => {
//     const { data: location, error } = await supabase
//         .from("locations")
//         .select("*")
//         .eq("location_id", Number(locationId))
//         .single();

//     if (error) {
//         throw new Error(error.message);
//     }

//     return { location };
// };

export const editLocation = async (
    locationId: string | number,
    formData: Partial<Location>
) => {
    const { data, error } = await supabase
        .from("locations")
        .update(formData)
        .eq("location_id", Number(locationId))
        .select()
        .single();

    if (error) {
        throw new Error(error.message);
    }

    return { data };
};

export const deleteLocation = async (locationId: string | number) => {
    const { data, error } = await supabase
        .from("locations")
        .update({ deleted_at: new Date() })
        .eq("location_id", Number(locationId))
        .select()
        .single();

    if (error) {
        throw new Error(error.message);
    }

    return { data };
};

export const createLocationForOrg = async (
  orgId: string,
  formData: { name: string; type: "STORE" | "STOCKROOM"; location_color_id: number | null } & Partial<LocationAddress>
) => {
  const { error } = await supabase.from("locations").insert({
    ...formData,
    organization_id: orgId,
  });
  if (error) throw new Error(error.message);
};

export const updateLocationMpStore = async (
  locationId: number,
  params: {
    mp_store_id: string;
    mp_store_external_id: string;
    mp_credential_id: number;
  }
) => {
  const { error } = await supabase
    .from("locations")
    .update(params)
    .eq("location_id", locationId);
  if (error) throw new Error(error.message);
};

export const clearLocationMpStore = async (locationId: number) => {
  const { error } = await supabase
    .from("locations")
    .update({ mp_store_id: null, mp_store_external_id: null, mp_credential_id: null })
    .eq("location_id", locationId);
  if (error) throw new Error(error.message);
};

export const updateLocation = async (
  locationId: number,
  formData: { name: string; type: "STORE" | "STOCKROOM"; location_color_id: number | null } & Partial<LocationAddress>
) => {
  const { error } = await supabase
    .from("locations")
    .update(formData)
    .eq("location_id", locationId);
  if (error) throw new Error(error.message);
};
