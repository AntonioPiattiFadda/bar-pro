import { useState, useEffect } from "react";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Check, AlertCircle, Loader2 } from "lucide-react";
import { autoCompleteAddress } from "@/service/geoapify";
import { geoapifyAddressAdapter } from "@/adapters/geoapifyAddress";
import type { CanonicalAddress } from "@/types/canonicalAddress";

export type AutoCompletePlace = {
  bbox: [number, number, number, number];
  geometry: {
    type: "Point";
    coordinates: [number, number];
  };
  properties: {
    address_line1: string;
    address_line2: string;
    city: string;
    country: string;
    country_code: string;
    formatted: string;
    lat: number;
    lon: number;
    name: string;
    place_id: string;
    postcode: string;
    district: string;
    quarter: string;
    street: string;
    state: string;
  };
};

const GooglePlacesInput = ({
  onChangeAddress,
  currentStringAddress,
  open,
  disabled,
  id,
}: {
  onChangeAddress: (address: CanonicalAddress | null) => void;
  currentStringAddress?: string;
  open: boolean;
  disabled?: boolean;
  id?: string;
}) => {
  const [query, setQuery] = useState("");
  const [isConfirmed, setIsConfirmed] = useState(false);
  const [isFetching, setIsFetching] = useState(false);
  const [autocompletePlaces, setAutocompletePlaces] = useState<AutoCompletePlace[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [debounceTimeout, setDebounceTimeout] = useState<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (currentStringAddress) {
      setQuery(currentStringAddress);
      // Si viene pre-cargado desde la DB, lo marcamos como confirmado
      setIsConfirmed(true);
    } else {
      setQuery("");
      setIsConfirmed(false);
      setIsFetching(false);
      setAutocompletePlaces([]);
      setShowSuggestions(false);
    }
  }, [currentStringAddress, open]);

  const handleChangeQuery = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setQuery(value);
    setIsConfirmed(false);
    setIsFetching(false);
    onChangeAddress(null); // address ya no está confirmada

    if (debounceTimeout) clearTimeout(debounceTimeout);

    if (!value) {
      setAutocompletePlaces([]);
      setShowSuggestions(false);
      return;
    }

    const timeout = setTimeout(() => {
      setIsFetching(true);
      autoCompleteAddress(value)
        .then((res) => {
          setIsFetching(false);
          if (res?.features?.length > 0) {
            setAutocompletePlaces(res.features);
            setShowSuggestions(true);
          } else {
            setAutocompletePlaces([]);
            setShowSuggestions(false);
          }
        })
        .catch((err) => {
          setIsFetching(false);
          console.error(err);
        });
    }, 400);

    setDebounceTimeout(timeout);
  };

  const handleSelectPlace = (place: AutoCompletePlace) => {
    const canonical = geoapifyAddressAdapter.toCanonical(place);
    setQuery(canonical.raw ?? "");
    setIsConfirmed(true);
    setShowSuggestions(false);
    onChangeAddress(canonical);
  };

  const isDirty = query.length > 0 && !isConfirmed;

  return (
    <div className="relative">
      <div className="relative">
        <Input
          id={id}
          name="address"
          value={query}
          onChange={handleChangeQuery}
          placeholder="Escribe una dirección"
          autoComplete="off"
          disabled={disabled}
          className={
            isConfirmed
              ? "pr-8 border-green-400 focus-visible:ring-green-300"
              : isDirty
              ? "pr-8 border-amber-400 focus-visible:ring-amber-300"
              : ""
          }
        />
        {isConfirmed && (
          <Check className="absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-green-500 pointer-events-none" />
        )}
        {!isConfirmed && isFetching && (
          <Loader2 className="absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-blue-400 animate-spin pointer-events-none" />
        )}
        {!isConfirmed && isDirty && !isFetching && (
          <AlertCircle className="absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-amber-400 pointer-events-none" />
        )}
      </div>

      {isDirty && !showSuggestions && !isFetching && (
        <p className="text-[11px] text-amber-600 mt-1">
          Seleccioná una opción de la lista para confirmar la dirección.
        </p>
      )}
      {isFetching && (
        <p className="text-[11px] text-blue-400 mt-1">Buscando direcciones…</p>
      )}

      {showSuggestions && (
        <Card className="border mt-2 max-h-64 overflow-y-auto bg-white absolute z-50 w-full shadow-lg">
          <button
            onClick={() => setShowSuggestions(false)}
            className="absolute top-1 right-1 w-7 h-7 border rounded-full flex items-center justify-center text-gray-500 hover:bg-gray-100"
          >
            ✕
          </button>
          {autocompletePlaces.map((place, index) => (
            <div
              key={index}
              onClick={() => handleSelectPlace(place)}
              className="cursor-pointer px-3 py-2.5 hover:bg-blue-50 border-b border-gray-100 last:border-0 text-sm text-gray-800 leading-snug"
            >
              {place.properties?.formatted || "Sin dirección disponible"}
            </div>
          ))}
        </Card>
      )}
    </div>
  );
};

export default GooglePlacesInput;
