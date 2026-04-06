import { supabase } from ".";
import type { Stock } from "@/types/stocks";

export type LotStockWithLocation = Stock & {
  location_name: string | null;
  location_type: "STOCK_ROOM" | "STORE" | null;
  location_color_id: number | null;
};

export const getLotStocks = async (lotId: number): Promise<{ lotStock: LotStockWithLocation[] }> => {
  const { data, error } = await supabase
    .from("stock")
    .select(`
      *,
      locations(name, type, location_color_id)
    `)
    .eq("lot_id", lotId)
    .is("deleted_at", null);

  if (error) throw new Error(error.message);

  const lotStock: LotStockWithLocation[] = (data ?? []).map((s) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const loc = (s as any).locations;
    return {
      ...s,
      locations: undefined,
      location_name: loc?.name ?? null,
      location_type: loc?.type ?? null,
      location_color_id: loc?.location_color_id ?? null,
    };
  });

  return { lotStock };
};

export const correctStockOversell = async (stockId: string) => {
  const { data, error } = await supabase.rpc("correct_oversell_stock", {
    p_stock_id: stockId,
  });

  if (error) throw new Error(error.message);
  return data;
};

export const checkHasOverSell = async ({
  productId,
  productPresentationId,
  locationId,
}: {
  productId: number | null;
  productPresentationId: number | null;
  locationId: number | null;
}) => {

  if (!productId || !productPresentationId || !locationId) {
    throw new Error("Faltan parámetros para verificar el sobreventa");
  }

  const { data, error } = await supabase.rpc("get_last_over_sell_stock", {
    p_product_id: Number(productId),
    p_location_id: Number(locationId),
  });


  if (error) {
    throw new Error(error.message);
  }

  return data;
};
