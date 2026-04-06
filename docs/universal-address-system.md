# Universal Address System — Omnix/Pediclick

## Problema

Cada servicio externo representa las direcciones de forma distinta:

- **MercadoPago**: `address_line` (string libre) + `latitude/longitude` separados
- **Google Places**: array de `address_components[]` con `types`
- **Manual/UI**: campos de formulario sueltos

El objetivo es tener **un único formato canónico** en la DB y mappers por servicio.

---

## Arquitectura

```
Fuente externa  →  Mapper específico  →  CanonicalAddress  →  DB (locations)
                                                          ↑
                                              Reverse mappers (para enviar a APIs)
```

---

## Tipo canónico TypeScript

```typescript
// Representación interna unificada
export interface CanonicalAddress {
  street_name:   string | null  // "Ingeniero Lopez"
  street_number: string | null  // "546"
  neighborhood:  string | null  // "Nueva Córdoba"
  city:          string | null  // "Córdoba"
  state:         string | null  // "Córdoba" / "AR-X"
  postal_code:   string | null  // "X5000ZSU"
  country:       string | null  // "Argentina"
  lat:           number | null
  lng:           number | null
  raw:           string | null  // string original completo, siempre
}
```

---

## Interfaz genérica de mapper

```typescript
export interface IAddressMapper<T> {
  toCanonical(source: T): CanonicalAddress
}
```

---

## Mapper: MercadoPago

```typescript
import type { MPStoreLocation } from './mp.types'

export const mpAddressMapper: IAddressMapper<MPStoreLocation> = {
  toCanonical(loc) {
    const parts = loc.address_line.split(',').map(s => s.trim())
    const streetMatch = parts[0]?.match(/^(.+?)\s+(\d[\w-]*)$/)

    return {
      street_name:   streetMatch?.[1] ?? parts[0] ?? null,
      street_number: streetMatch?.[2] ?? null,
      neighborhood:  null,
      city:          loc.city ?? parts[1] ?? null,
      state:         loc.state_id ?? parts[2] ?? null,
      postal_code:   loc.zip_code ?? null,
      country:       parts[parts.length - 1] ?? null,
      lat:           loc.latitude,
      lng:           loc.longitude,
      raw:           loc.address_line,
    }
  }
}
```

---

## Schema DB — tabla `locations`

### Migración SQL

```sql
-- 1. Renombrar columnas al formato canónico
alter table public.locations
  rename column address             to addr_raw;
alter table public.locations
  rename column address_street      to addr_street;
alter table public.locations
  rename column address_number      to addr_number;
alter table public.locations
  rename column address_city        to addr_city;
alter table public.locations
  rename column address_postal_code to addr_postal_code;
alter table public.locations
  rename column address_neighborhood to addr_neighborhood;
alter table public.locations
  rename column address_country     to addr_country;

-- 2. Agregar columna faltante
alter table public.locations
  add column addr_state text null;

-- 3. Migrar datos de columnas duplicadas
update public.locations set
  addr_street = coalesce(addr_street, street_name),
  addr_number = coalesce(addr_number, street_number),
  addr_city   = coalesce(addr_city, city_name),
  lat         = coalesce(lat, latitude),
  lng         = coalesce(lng, longitude)
where
  street_name   is not null or
  street_number is not null or
  city_name     is not null or
  latitude      is not null or
  longitude     is not null;

-- 4. Dropear columnas duplicadas/obsoletas
alter table public.locations
  drop column street_name,
  drop column street_number,
  drop column city_name,
  drop column state_name,
  drop column latitude,
  drop column longitude;
```

### Columnas de dirección resultantes

| Columna            | Tipo             | Descripción                        |
|--------------------|------------------|------------------------------------|
| `addr_raw`         | text             | String original de la API fuente   |
| `addr_street`      | text             | Nombre de calle                    |
| `addr_number`      | text             | Altura / número                    |
| `addr_neighborhood`| text             | Barrio                             |
| `addr_city`        | text             | Ciudad                             |
| `addr_state`       | text             | Provincia / estado                 |
| `addr_postal_code` | text             | Código postal                      |
| `addr_country`     | text             | País                               |
| `lat`              | double precision | Latitud                            |
| `lng`              | double precision | Longitud                           |

---

## Types TypeScript para Supabase

```typescript
// Columnas de dirección (subconjunto reutilizable)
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

// Row completa de la tabla
export interface LocationRow extends LocationAddress {
  location_id:          number
  created_at:           string
  updated_at:           string | null
  deleted_at:           string | null
  type:                 string
  name:                 string | null
  organization_id:      string | null
  location_color_id:    number
  mp_store_id:          string | null
  mp_store_external_id: string | null
  mp_credential_id:     number | null
}
```

---

## Helper: CanonicalAddress → DB row

```typescript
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
```

---

## Uso completo — sync de store MP

```typescript
const canonical = mpAddressMapper.toCanonical(store.location)
const addrRow   = canonicalToLocationRow(canonical)

await supabase.from('locations').upsert({
  ...addrRow,
  name:                 store.name,
  mp_store_id:          store.id,
  mp_store_external_id: store.external_id,
  mp_credential_id:     credentialId,
  organization_id:      organizationId,
  location_color_id:    defaultColorId,
  type:                 'store',
})
```

---

## Agregar un nuevo servicio externo

1. Crear `src/mappers/googleAddressMapper.ts` implementando `IAddressMapper<GooglePlace>`
2. Retornar un `CanonicalAddress` desde `toCanonical()`
3. Usar `canonicalToLocationRow()` para persistir — sin tocar nada más

No se modifica el schema de DB ni los helpers existentes.
