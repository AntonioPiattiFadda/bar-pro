import type { AutoCompletePlace } from "@/components/mapsApi/GooglePlacesInput";
import type { CanonicalAddress, IAddressMapper } from "@/types/canonicalAddress";

export const geoapifyAddressAdapter: IAddressMapper<AutoCompletePlace> = {
  toCanonical(place): CanonicalAddress {
    const { properties } = place;

    const parts = properties.address_line1?.split(" ") ?? [];
    const lastPart = parts[parts.length - 1];
    const hasNumber = parts.length > 1 && !isNaN(Number(lastPart)) && lastPart !== "";

    return {
      street_name:   hasNumber ? parts.slice(0, -1).join(" ") : (properties.address_line1 ?? null),
      street_number: hasNumber ? lastPart : null,
      neighborhood:  properties.quarter || properties.district || null,
      city:          properties.city ?? null,
      state:         properties.state ?? null,
      postal_code:   properties.postcode ?? null,
      country:       properties.country ?? null,
      lat:           properties.lat ?? null,
      lng:           properties.lon ?? null,
      raw:           properties.formatted ?? null,
    };
  },
};
