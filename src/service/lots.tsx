import type { Lot } from "@/types/lots";
import type { LotExtraCost } from "@/types/lotExtraCosts";
import { supabase } from ".";
import { getOrganizationId } from "./profiles";
import type { LotContainersStock } from "@/types/lotContainersStock";
import type { Stock } from "@/types/stocks";

export const createLot = async (
  lot: Lot,
  stock: Stock[],
  lotContainersStock: LotContainersStock[],
  extraCosts: Pick<LotExtraCost, "extra_cost_preset_id" | "extra_cost_name" | "cost_per_unit">[] = [],
) => {
  const organizationId = await getOrganizationId();

  console.log('[createLot] p_lot.product_presentation_id:', lot.product_presentation_id, '| full lot:', lot);

  const { data, error } = await supabase.rpc("add_stock", {
    p_lot: lot,
    p_stocks: stock,
    p_lot_containers_location: lotContainersStock,
    p_organization_id: organizationId,
    p_extra_costs: extraCosts,
  });

  if (error) {
    console.error("Error creating lot:", error);
    throw error;
  }

  return data;
};

export const getFollowingLotNumber = async (productId: number): Promise<number> => {
  const { data, error } = await supabase
    .from("lots")
    .select("lot_number")
    .eq("product_id", productId)
    .is("deleted_at", null)
    .order("lot_number", { ascending: false }) // ordenar de mayor a menor
    .limit(1)

  if (error && error.code !== "PGRST116") {
    // PGRST116 = no rows found, lo tratamos como "no hay lotes"
    throw new Error(error.message);
  }

  const lastLotNumber = data?.[0]?.lot_number ?? 0;
  return lastLotNumber + 1;
};

export const getLastLotCosts = async (productPresentationId: number) => {
  const { data, error } = await supabase
    .rpc("get_last_lot_costs", { p_product_presentation_id: productPresentationId });

  if (error) throw error;
  return data as { final_cost_per_unit: number | null } | null;
};

export const getLastLotForPresentation = async (productPresentationId: number): Promise<Lot | null> => {
  const { data, error } = await supabase
    .from("lots")
    .select("*")
    .eq("product_presentation_id", productPresentationId)
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  return data as Lot | null;
};

export const getLastLotForProduct = async (productId: number): Promise<Lot | null> => {
  const { data, error } = await supabase
    .from("lots")
    .select("*")
    .eq("product_id", productId)
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  return data as Lot | null;
};

export const updateLotCosts = async (
  lotId: number,
  lot: Partial<Lot>,
  extraCosts: Pick<LotExtraCost, "extra_cost_preset_id" | "extra_cost_name" | "cost_per_unit">[] = [],
) => {
  const { data, error } = await supabase.rpc("update_lot_costs", {
    p_lot_id: lotId,
    p_lot: lot,
    p_extra_costs: extraCosts,
  });

  if (error) {
    console.error("Error updating lot costs:", error);
    throw error;
  }

  return data;
};

export const getLotExtraCosts = async (lotId: number): Promise<LotExtraCost[]> => {
  const { data, error } = await supabase
    .from("lot_extra_costs")
    .select("*")
    .eq("lot_id", lotId)
    .is("deleted_at", null);
  if (error) throw error;
  return (data ?? []) as LotExtraCost[];
};

export const getLotById = async (lotId: number): Promise<Lot | null> => {
  const { data, error } = await supabase
    .from("lots")
    .select("*")
    .eq("lot_id", lotId)
    .is("deleted_at", null)
    .maybeSingle();
  if (error) throw error;
  return data as Lot | null;
};

export const deleteLot = async (lotId: number) => {
  const { error } = await supabase.rpc("delete_lot", { p_lot_id: lotId });
  if (error) throw new Error(error.message);
};

export const closeLot = async (lotId: number) => {

  const { data, error } = await supabase
    .from("lots")
    .update({ is_finished: true })
    .eq("lot_id", lotId)
    .select();

  if (error) {
    console.error("Error closing lot:", error);
    throw error;
  }

  return data;
};
