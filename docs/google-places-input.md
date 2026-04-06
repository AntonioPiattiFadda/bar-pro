# GooglePlacesInput — Implementación detallada

Equivalente al componente `GeoapifyInput` pero usando la **Google Places API (New)**
para buscar locales, negocios y direcciones con autocompletado.

---

## 1. Diferencias clave con Geoapify

| Aspecto | Geoapify | Google Places |
|---|---|---|
| Llamada HTTP | `fetch` directo desde el cliente | Requiere script SDK o fetch con CORS habilitado |
| Formato de respuesta | GeoJSON (`features[]`) | `predictions[]` (Autocomplete) → detalle con `place_id` |
| Flujo | 1 llamada → lista con coordenadas | 2 llamadas: autocomplete → después `getDetails` para coords |
| Filtro de país | `?filter=countrycode:es` | `componentRestrictions: { country: 'es' }` |
| Tipos de lugar | Solo direcciones | Puede filtrar por `establishment`, `address`, etc. |
| Clave API | `VITE_GEOAPIFY_API_KEY` | `VITE_GOOGLE_PLACES_API_KEY` |

---

## 2. Setup: cargar el SDK de Google

Google Places **no se puede llamar directamente con fetch desde el browser** sin problemas de CORS en producción. La forma oficial es cargar el script de Maps JavaScript API.

### 2.1 Añadir la variable de entorno

```env
VITE_GOOGLE_PLACES_API_KEY=tu_clave_aqui
```

La clave debe tener habilitadas en Google Cloud Console:
- **Places API (New)** o **Places API** (legacy)
- **Maps JavaScript API** (si usas el SDK)

### 2.2 Cargar el script en `index.html`

```html
<!-- index.html -->
<script
  src="https://maps.googleapis.com/maps/api/js?key=YOUR_KEY&libraries=places"
  async
  defer
></script>
```

O cargarlo dinámicamente desde un hook (ver sección 4.2).

### 2.3 Declarar los tipos globales (TypeScript)

Instalar los tipos oficiales:

```bash
npm install -D @types/google.maps
```

Esto expone `window.google.maps.places` en el contexto global.

---

## 3. Tipos

### 3.1 Tipo de predicción (autocomplete)

```ts
// types/googlePlaces.ts

export type GooglePrediction = {
  place_id: string;
  description: string; // texto legible: "Calle Gran Vía, 28, Madrid, España"
  structured_formatting: {
    main_text: string;        // "Calle Gran Vía, 28"
    secondary_text: string;   // "Madrid, España"
  };
  types: string[]; // ["street_address", "geocode"] o ["establishment", "point_of_interest"]
};
```

### 3.2 Tipo del detalle de un lugar

Cuando el usuario selecciona una predicción, se hace una segunda llamada con `place_id` para obtener coordenadas y componentes de dirección:

```ts
export type GooglePlaceDetail = {
  place_id: string;
  formatted_address: string;
  geometry: {
    location: {
      lat: () => number; // función, no valor directo
      lng: () => number;
    };
  };
  address_components: {
    long_name: string;
    short_name: string;
    types: string[]; // "street_number", "route", "locality", "postal_code", "country", etc.
  }[];
  name?: string; // nombre del local si es un "establishment"
};
```

### 3.3 Tipo de salida normalizado

Replicar `FormattedClientOrPropertyAddress` del proyecto actual o importarla directamente si el nuevo proyecto comparte la misma estructura:

```ts
export type FormattedAddress = {
  addressPostalCode?: string;
  addressCountry?: string;
  addressNeighborhood?: string;
  addressStreet?: string;
  addressNumber?: string;
  addressCity?: string;
  placeName?: string; // nuevo campo: nombre del local (si es establishment)
  coordinates?: {
    lat: number;
    lon: number; // mantener "lon" para compatibilidad con el proyecto actual
  };
};
```

---

## 4. Funciones del servicio

### 4.1 `getAutocompletePredictions(query, types?)`

Llama al servicio `AutocompleteService` del SDK de Google.

```ts
// service/googlePlaces.ts

/**
 * Devuelve hasta 5 predicciones para el texto ingresado.
 * @param query   - texto que escribe el usuario
 * @param types   - ["establishment"] para locales, ["address"] para direcciones,
 *                  omitir o pasar [] para ambos
 * @param country - código ISO 3166-1 alpha-2, ej: "es"
 */
export const getAutocompletePredictions = (
  query: string,
  types: string[] = [],
  country = "es"
): Promise<GooglePrediction[]> => {
  return new Promise((resolve, reject) => {
    if (!window.google) {
      reject(new Error("Google Maps SDK no cargado"));
      return;
    }

    const service = new window.google.maps.places.AutocompleteService();

    const request: google.maps.places.AutocompletionRequest = {
      input: query,
      componentRestrictions: { country },
      ...(types.length > 0 && { types }),
    };

    service.getPlacePredictions(request, (predictions, status) => {
      if (
        status === window.google.maps.places.PlacesServiceStatus.OK &&
        predictions
      ) {
        resolve(predictions as unknown as GooglePrediction[]);
      } else if (
        status === window.google.maps.places.PlacesServiceStatus.ZERO_RESULTS
      ) {
        resolve([]);
      } else {
        reject(new Error(`Places API error: ${status}`));
      }
    });
  });
};
```

### 4.2 `getPlaceDetails(placeId)`

Necesita un elemento DOM invisible para instanciar `PlacesService` (limitación del SDK):

```ts
/**
 * Obtiene los detalles completos de un lugar por su place_id.
 * Incluye coordenadas, address_components y nombre del local.
 */
export const getPlaceDetails = (
  placeId: string
): Promise<GooglePlaceDetail> => {
  return new Promise((resolve, reject) => {
    // PlacesService requiere un elemento HTML o un mapa como contenedor
    const dummyDiv = document.createElement("div");
    const service = new window.google.maps.places.PlacesService(dummyDiv);

    const request: google.maps.places.PlaceDetailsRequest = {
      placeId,
      fields: [
        "place_id",
        "formatted_address",
        "geometry",
        "address_components",
        "name",
      ],
    };

    service.getDetails(request, (place, status) => {
      if (
        status === window.google.maps.places.PlacesServiceStatus.OK &&
        place
      ) {
        resolve(place as unknown as GooglePlaceDetail);
      } else {
        reject(new Error(`Place details error: ${status}`));
      }
    });
  });
};
```

### 4.3 `formatGooglePlaceToAddress(detail)`

Convierte la respuesta de Google al tipo normalizado. La clave está en leer `address_components` por `types`:

```ts
/**
 * Mapeo de address_components de Google al tipo interno FormattedAddress.
 *
 * Componentes relevantes de Google:
 *   "route"              → nombre de la calle (ej: "Calle de Alcalá")
 *   "street_number"      → número (ej: "28")
 *   "postal_code"        → código postal
 *   "locality"           → ciudad (ej: "Madrid")
 *   "sublocality_level_1"→ barrio/distrito
 *   "country"            → país (long_name) o código (short_name)
 *   "administrative_area_level_1" → comunidad autónoma
 *   "administrative_area_level_2" → provincia
 */
export const formatGooglePlaceToAddress = (
  detail: GooglePlaceDetail
): FormattedAddress => {
  const get = (type: string, nameType: "long_name" | "short_name" = "long_name") =>
    detail.address_components.find((c) => c.types.includes(type))?.[nameType] ?? "";

  return {
    addressStreet: get("route"),
    addressNumber: get("street_number"),
    addressPostalCode: get("postal_code"),
    addressCity: get("locality") || get("administrative_area_level_2"),
    addressNeighborhood: get("sublocality_level_1"),
    addressCountry: get("country"),
    placeName: detail.name, // nombre del local (solo si es "establishment")
    coordinates: {
      lat: detail.geometry.location.lat(),
      lon: detail.geometry.location.lng(), // Google usa "lng", normalizar a "lon"
    },
  };
};
```

---

## 5. Hook de carga del SDK

Para evitar cargarlo en `index.html` y tener más control:

```ts
// hooks/useGoogleMapsSDK.ts

import { useEffect, useState } from "react";

export const useGoogleMapsSDK = () => {
  const [loaded, setLoaded] = useState(
    typeof window !== "undefined" && !!window.google?.maps
  );

  useEffect(() => {
    if (loaded) return;

    const existingScript = document.querySelector(
      'script[src*="maps.googleapis.com"]'
    );
    if (existingScript) {
      existingScript.addEventListener("load", () => setLoaded(true));
      return;
    }

    const script = document.createElement("script");
    script.src = `https://maps.googleapis.com/maps/api/js?key=${import.meta.env.VITE_GOOGLE_PLACES_API_KEY}&libraries=places`;
    script.async = true;
    script.defer = true;
    script.onload = () => setLoaded(true);
    document.head.appendChild(script);
  }, []);

  return loaded;
};
```

---

## 6. Componente `GooglePlacesInput`

Estructura idéntica a `GeoapifyInput` pero con el flujo de 2 llamadas:

```tsx
// components/mapsApi/GooglePlacesInput.tsx

import { useState, useEffect } from "react";
import { Input } from "../ui/input";
import { Card, CardDescription } from "../ui/card";
import { useGoogleMapsSDK } from "@/hooks/useGoogleMapsSDK";
import {
  getAutocompletePredictions,
  getPlaceDetails,
  formatGooglePlaceToAddress,
} from "@/service/googlePlaces";
import type { GooglePrediction, FormattedAddress } from "@/types/googlePlaces";

const GooglePlacesInput = ({
  onChangeAddress,
  currentStringAddress,
  open,
  disabled,
  searchTypes = [],       // [] = todo, ["establishment"] = solo locales
  country = "es",
}: {
  onChangeAddress: (address: FormattedAddress) => void;
  currentStringAddress?: string;
  open: boolean;
  disabled?: boolean;
  searchTypes?: string[];
  country?: string;
}) => {
  const sdkLoaded = useGoogleMapsSDK();
  const [query, setQuery] = useState("");
  const [predictions, setPredictions] = useState<GooglePrediction[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [debounceTimeout, setDebounceTimeout] = useState<NodeJS.Timeout | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Sincronizar con valor inicial (igual que GeoapifyInput)
  useEffect(() => {
    if (currentStringAddress) {
      setQuery(currentStringAddress);
    } else {
      setQuery("");
      setPredictions([]);
      setShowSuggestions(false);
    }
  }, [currentStringAddress, open]);

  const handleChangeQuery = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setQuery(value);

    if (debounceTimeout) clearTimeout(debounceTimeout);

    if (!value) {
      setPredictions([]);
      setShowSuggestions(false);
      return;
    }

    if (!sdkLoaded) return;

    const timeout = setTimeout(() => {
      getAutocompletePredictions(value, searchTypes, country)
        .then((results) => {
          setPredictions(results);
          setShowSuggestions(results.length > 0);
        })
        .catch(console.error);
    }, 400); // mismo debounce que Geoapify

    setDebounceTimeout(timeout);
  };

  // DIFERENCIA CLAVE vs Geoapify:
  // Al seleccionar hay que hacer una segunda llamada para obtener coords
  const handleSelectPlace = async (prediction: GooglePrediction) => {
    setShowSuggestions(false);
    setQuery(prediction.description);
    setLoadingDetail(true);

    try {
      const detail = await getPlaceDetails(prediction.place_id);
      const formatted = formatGooglePlaceToAddress(detail);
      onChangeAddress(formatted);
    } catch (err) {
      console.error("Error obteniendo detalle del lugar:", err);
    } finally {
      setLoadingDetail(false);
    }
  };

  return (
    <div className="relative">
      <Input
        name="address"
        value={query}
        onChange={handleChangeQuery}
        placeholder="Busca un local o dirección..."
        autoComplete="off"
        disabled={disabled || loadingDetail}
      />

      {/* Atribución obligatoria de Google */}
      {showSuggestions && (
        <Card className="border mt-2 max-h-48 overflow-y-auto bg-white absolute z-50 w-full">
          <button
            onClick={() => setShowSuggestions(false)}
            className="absolute top-1 right-1 w-8 h-8 border rounded-full flex items-center justify-center"
          >
            ✕
          </button>

          {predictions.map((prediction) => (
            <CardDescription
              key={prediction.place_id}
              onClick={() => handleSelectPlace(prediction)}
              className="cursor-pointer p-2 hover:bg-blue-100 whitespace-nowrap overflow-hidden text-ellipsis"
            >
              <span className="font-medium">
                {prediction.structured_formatting.main_text}
              </span>
              <span className="text-gray-400 text-xs ml-1">
                {prediction.structured_formatting.secondary_text}
              </span>
            </CardDescription>
          ))}

          {/* Requerido por los ToS de Google */}
          <div className="p-1 flex justify-end">
            <img
              src="https://developers.google.com/static/maps/documentation/images/google_on_white.png"
              alt="Powered by Google"
              className="h-4"
            />
          </div>
        </Card>
      )}
    </div>
  );
};

export default GooglePlacesInput;
```

---

## 7. Uso del componente

### Buscar cualquier tipo de lugar (dirección o local)

```tsx
<GooglePlacesInput
  open={isModalOpen}
  currentStringAddress={formData.stringAddress}
  onChangeAddress={(addr) => setFormData({ ...formData, address: addr })}
/>
```

### Buscar solo locales/negocios

```tsx
<GooglePlacesInput
  open={isModalOpen}
  searchTypes={["establishment"]}
  onChangeAddress={(addr) => }
/>
```

---

## 8. Flujo completo paso a paso

```
Usuario escribe "Bar El Pato"
        │
        ▼ (debounce 400ms)
getAutocompletePredictions("Bar El Pato", ["establishment"])
        │
        ▼ Google devuelve predictions[]
[
  { place_id: "ChIJ...", description: "Bar El Pato, Calle Mayor 4, Madrid" },
  { place_id: "ChIJ...", description: "Bar El Pato II, Avenida..., Barcelona" },
]
        │
        ▼ Usuario hace clic en la primera opción
getPlaceDetails("ChIJ...")
        │
        ▼ Google devuelve detail con geometry y address_components
formatGooglePlaceToAddress(detail)
        │
        ▼ Resultado normalizado
{
  placeName: "Bar El Pato",
  addressStreet: "Calle Mayor",
  addressNumber: "4",
  addressCity: "Madrid",
  addressPostalCode: "28013",
  addressCountry: "España",
  coordinates: { lat: 40.4153, lon: -3.7074 }
}
        │
        ▼
onChangeAddress(resultado) → el padre actualiza su estado
```

---

## 9. Notas importantes

### ToS de Google
- Obligatorio mostrar el logo "Powered by Google" cuando se muestran resultados.
- No se pueden almacenar los `place_id` de forma indefinida; según ToS deben refrescarse cada 12 meses.
- No cachear resultados de la API.

### Costos
- `Autocomplete` cobra por sesión o por request según configuración.
- `Place Details` también cobra por request y por los campos solicitados.
- Para minimizar costos usar **Autocomplete Session Tokens** (ver documentación oficial de Google).

### Alternativa sin SDK (solo fetch)
Si no quieres cargar el script de Google, puedes usar la **Places API (New) HTTP** mediante un proxy en el backend para no exponer la API key en el cliente:

```
Frontend → POST /api/places/autocomplete { query }
Backend  → fetch("https://places.googleapis.com/v1/places:autocomplete", { headers: { "X-Goog-Api-Key": KEY } })
Backend  → devuelve predictions al frontend
```

Esto evita exponer la clave y elimina la necesidad del SDK.
