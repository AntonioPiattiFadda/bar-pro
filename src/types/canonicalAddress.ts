export interface CanonicalAddress {
  street_name:   string | null
  street_number: string | null
  neighborhood:  string | null
  city:          string | null
  state:         string | null
  postal_code:   string | null
  country:       string | null
  lat:           number | null
  lng:           number | null
  raw:           string | null
}

export interface IAddressMapper<T> {
  toCanonical(source: T): CanonicalAddress
}

export interface LocationAddress {
  addr_raw:           string | null
  addr_street:        string | null
  addr_number:        string | null
  addr_neighborhood:  string | null
  addr_city:          string | null
  addr_state:         string | null
  addr_postal_code:   string | null
  addr_country:       string | null
  lat:                number | null
  lng:                number | null
}

export function canonicalToLocationRow(addr: CanonicalAddress): LocationAddress {
  return {
    addr_raw:          addr.raw,
    addr_street:       addr.street_name,
    addr_number:       addr.street_number,
    addr_neighborhood: addr.neighborhood,
    addr_city:         addr.city,
    addr_state:        addr.state,
    addr_postal_code:  addr.postal_code,
    addr_country:      addr.country,
    lat:               addr.lat,
    lng:               addr.lng,
  }
}
