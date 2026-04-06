import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { UseLocationsContext } from "@/contexts/LocationsContext";
import { getLocationColors } from "@/service/locationColors";

export const useLocationAccentColor = (): string | null => {
  const [searchParams] = useSearchParams();
  const { locations } = UseLocationsContext();

  const { data: colors = [] } = useQuery({
    queryKey: ["location-colors"],
    queryFn: getLocationColors,
    staleTime: Infinity,
  });

  const locParam = searchParams.get("loc");
  if (!locParam || locParam === "NO_LOCATION") return null;

  const location = locations.find((l) => l.location_id.toString() === locParam);
  if (!location?.location_color_id) return null;

  const color = colors.find((c) => c.location_color_id === location.location_color_id);
  return color?.location_color ?? null;
};
