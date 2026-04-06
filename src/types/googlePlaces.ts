export type GooglePrediction = {
  place_id: string;
  description: string;
  structured_formatting: {
    main_text: string;
    secondary_text: string;
  };
  types: string[];
};

export type GooglePlaceDetail = {
  place_id: string;
  formatted_address: string;
  geometry: {
    location: {
      lat: () => number;
      lng: () => number;
    };
  };
  address_components: {
    long_name: string;
    short_name: string;
    types: string[];
  }[];
  name?: string;
};

export type FormattedAddress = {
  addressPostalCode?: string;
  addressCountry?: string;
  addressNeighborhood?: string;
  addressStreet?: string;
  addressNumber?: string;
  addressCity?: string;
  placeName?: string;
  coordinates?: {
    lat: number;
    lon: number;
  };
};
