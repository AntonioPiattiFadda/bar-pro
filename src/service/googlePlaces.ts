import type {
  FormattedAddress,
  GooglePlaceDetail,
  GooglePrediction,
} from "@/types/googlePlaces";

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

/**
 * Obtiene los detalles completos de un lugar por su place_id.
 * Incluye coordenadas, address_components y nombre del local.
 */
export const getPlaceDetails = (
  placeId: string
): Promise<GooglePlaceDetail> => {
  return new Promise((resolve, reject) => {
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

/**
 * Mapeo de address_components de Google al tipo interno FormattedAddress.
 */
export const formatGooglePlaceToAddress = (
  detail: GooglePlaceDetail
): FormattedAddress => {
  const get = (
    type: string,
    nameType: "long_name" | "short_name" = "long_name"
  ) =>
    detail.address_components.find((c) => c.types.includes(type))?.[
      nameType
    ] ?? "";

  const result = {
    addressStreet: get("route"),
    addressNumber: get("street_number"),
    addressPostalCode: get("postal_code"),
    addressCity: get("locality") || get("administrative_area_level_2"),
    addressNeighborhood: get("sublocality_level_1"),
    addressCountry: get("country"),
    placeName: detail.name,
    coordinates: {
      lat: detail.geometry.location.lat(),
      lon: detail.geometry.location.lng(),
    },
  };
  return result;
};
