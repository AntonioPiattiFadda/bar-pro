import { supabase } from ".";
import type { LocationColor } from "@/types/locationColors";

export const getLocationColors = async (): Promise<LocationColor[]> => {
  const { data, error } = await supabase
    .from("location_colors")
    .select("location_color_id, location_color, created_at")
    .order("location_color_id", { ascending: true });

  if (error) throw new Error(error.message);

  return data as LocationColor[];
};
