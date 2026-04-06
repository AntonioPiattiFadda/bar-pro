import { handleSupabaseError } from "@/utils/handleSupabaseErrors";
import { supabase } from ".";
import { getOrganizationId } from "./profiles";
import type { SubapaseConstrains } from "@/types/shared";
import type { SellType, SellUnit } from "@/types";

export const entityConstraints: SubapaseConstrains[] = [{
  value: "unique_shortcode_per_owner",
  errorMsg: "El código corto ya está en uso para otro envase de producto.",
},
{
  value: "unique_presentation_per_owner_and_product",
  errorMsg: "Ya existe un envase con ese nombre para este producto.",
}
];

export const getProductPresentations = async (
  productId: number | null,
  isFetchWithLots: boolean = false,
  isFetchedWithLotContainersLocation: boolean = false,
  locationId: number | null = null,
) => {

  if (!productId) {
    return [];
  }

  const organizationId = await getOrganizationId();

  const presentationsSelect = `
    product_presentation_id,
    product_presentation_name,
    short_code,
    sell_type,
    sell_unit,
    bulk_quantity_equivalence,
    auto_stock_calc,
    sort_order,
    prices(price_id, location_id, price, qty_per_price, logic_type, observations, valid_until, disabled_prices(location_id), enabled_prices_clients(client_id))
  `;

  const { data: presentations, error } = await supabase
    .from("product_presentations")
    .select(presentationsSelect)
    .is("deleted_at", null)
    .eq("organization_id", organizationId)
    .eq("product_id", productId);

  if (error) throw new Error(error.message);

  if (!isFetchWithLots) {
    return presentations;
  }

  if (isFetchedWithLotContainersLocation) {
    const { data: lots, error: lotsError } = await supabase
      .from("lots")
      .select(`
        lot_id,
        created_at,
        is_sold_out,
        final_cost_per_unit,
        stock!inner(*,
          lot_containers_stock(*)
        )
      `)
      .eq("product_id", productId)
      .is("deleted_at", null)
      .eq("stock.location_id", locationId)
      .gt("stock.quantity", 0);


    if (lotsError) throw new Error(lotsError.message);

    return (presentations ?? []).map((p) => ({ ...p, lots: lots ?? [] }));
  }

  // isFetchWithLots = true, isFetchedWithLotContainersLocation = false
  const { data: lots, error: lotsError } = await supabase
    .from("lots")
    .select(`
      lot_id,
      created_at,
      is_sold_out,
      final_cost_per_unit,
      stock(*)
    `)
    .eq("product_id", productId)
    .is("deleted_at", null);

  if (lotsError) throw new Error(lotsError.message);

  return (presentations ?? []).map((p) => ({ ...p, lots: lots ?? [] }));
};

export const getProductPresentation = async (productPresentationId: number | null) => {
  const organizationId = await getOrganizationId();
  const { data: presentation, error } = await supabase
    .from("product_presentations")
    .select(`
      *,
      products(product_name)
        `)
    .is("deleted_at", null) // Exclude soft-deleted providers
    .eq("organization_id", organizationId)
    .eq("product_presentation_id", productPresentationId)
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return { presentation, error };
};

export const createProductPresentation = async (name: string, shortCode: number | null, productId: number, bulkQuantityEquivalence: number | null, sellType: SellType, sellUnit: SellUnit, autoStockCalc: boolean = true, sortOrder: number = 0) => {
  const organizationId = await getOrganizationId();
  const { data, error } = await supabase
    .from("product_presentations")
    .insert({ product_presentation_name: name, short_code: shortCode, organization_id: organizationId, product_id: productId, bulk_quantity_equivalence: bulkQuantityEquivalence, sell_type: sellType, sell_unit: sellUnit, auto_stock_calc: autoStockCalc, sort_order: sortOrder })
    .select()
    .single();

  if (error) {
    handleSupabaseError(error, entityConstraints);
  }

  return data;

};

export const updateProductPresentation = async (
  id: number,
  data: {
    product_presentation_name: string;
    short_code: number | null;
    bulk_quantity_equivalence: number | null;
    sell_type: SellType;
    sell_unit: SellUnit;
    auto_stock_calc: boolean;
    sort_order: number;
  }
) => {
  const { error } = await supabase
    .from("product_presentations")
    .update({
      product_presentation_name: data.product_presentation_name,
      short_code: data.short_code,
      bulk_quantity_equivalence: data.bulk_quantity_equivalence,
      sell_type: data.sell_type,
      sell_unit: data.sell_unit,
      auto_stock_calc: data.auto_stock_calc,
      sort_order: data.sort_order,
    })
    .eq("product_presentation_id", id);

  if (error) {
    handleSupabaseError(error, entityConstraints);
  }
};

export const checkIfPresentationShortCodeIsAvailable = async (
  shortCode: number,
  excludePresentationId?: number | null
) => {
  const organizationId = await getOrganizationId();

  const { data, error } = await supabase
    .from("product_presentations")
    .select("product_presentation_id, product_presentation_name, products(product_name)")
    .eq("short_code", shortCode)
    .eq("organization_id", organizationId)
    .is("deleted_at", null);

  if (error) throw new Error(error.message);

  const filtered = (data ?? []).filter(
    (p) => p.product_presentation_id !== excludePresentationId
  );

  const presentations = filtered.map((p) => ({
    product_presentation_id: p.product_presentation_id,
    product_presentation_name: p.product_presentation_name,
    products: Array.isArray(p.products) && p.products.length > 0 ? p.products[0] : null,
  }));

  return {
    isAvailable: filtered.length === 0,
    presentations: presentations as { product_presentation_id: number; product_presentation_name: string; products: { product_name: string } | null }[],
  };
};

export const patchPresentationShortCode = async (
  presentationId: number,
  shortCode: number | null
) => {
  const { error } = await supabase
    .from("product_presentations")
    .update({ short_code: shortCode })
    .eq("product_presentation_id", presentationId);

  if (error) throw new Error(error.message);
};

export type PresentationSearchResult = {
  product_presentation_id: number;
  product_presentation_name: string;
  short_code: number | null;
  product_id: number;
  product_name: string;
  bulk_quantity_equivalence: number | null;
  sell_unit: string | null;
};

const PP_SEARCH_SELECT = "product_presentation_id, product_presentation_name, short_code, product_id, bulk_quantity_equivalence, sell_unit, products(product_name)";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mapPresentationRow = (d: any): PresentationSearchResult => ({
  product_presentation_id: d.product_presentation_id,
  product_presentation_name: d.product_presentation_name,
  short_code: d.short_code,
  product_id: d.product_id,
  product_name: d.products?.product_name ?? "",
  bulk_quantity_equivalence: d.bulk_quantity_equivalence ?? null,
  sell_unit: d.sell_unit ?? null,
});

export const searchPresentationsByName = async (query: string): Promise<PresentationSearchResult[]> => {
  if (!query.trim()) return [];
  const organizationId = await getOrganizationId();
  const q = query.trim();

  const byPresentationName = supabase
    .from("product_presentations")
    .select(PP_SEARCH_SELECT)
    .is("deleted_at", null)
    .eq("organization_id", organizationId)
    .ilike("product_presentation_name", `%${q}%`)
    .order("product_presentation_name", { ascending: true })
    .limit(40);

  const byProductName = (async () => {
    const { data: matchingProducts } = await supabase
      .from("products")
      .select("product_id")
      .is("deleted_at", null)
      .eq("organization_id", organizationId)
      .ilike("product_name", `%${q}%`)
      .limit(15);
    if (!matchingProducts?.length) return { data: [] };
    const ids = matchingProducts.map((p) => p.product_id);
    return supabase
      .from("product_presentations")
      .select(PP_SEARCH_SELECT)
      .is("deleted_at", null)
      .eq("organization_id", organizationId)
      .in("product_id", ids)
      .order("product_presentation_name", { ascending: true })
      .limit(40);
  })();

  const [ppRes, prodRes] = await Promise.all([byPresentationName, byProductName]);

  if (ppRes.error) throw new Error(ppRes.error.message);

  const seen = new Set<number>();
  const results: PresentationSearchResult[] = [];

  for (const d of [...(ppRes.data ?? []), ...((prodRes.data as unknown[]) ?? [])]) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const row = mapPresentationRow(d as any);
    if (!seen.has(row.product_presentation_id)) {
      seen.add(row.product_presentation_id);
      results.push(row);
    }
  }

  return results.sort((a, b) =>
    a.product_presentation_name.localeCompare(b.product_presentation_name)
  );
};

export const getPresentationByShortCode = async (shortCode: number): Promise<PresentationSearchResult | null> => {
  const organizationId = await getOrganizationId();
  const { data, error } = await supabase
    .from("product_presentations")
    .select("product_presentation_id, product_presentation_name, short_code, product_id, bulk_quantity_equivalence, sell_unit, products(product_name)")
    .is("deleted_at", null)
    .eq("organization_id", organizationId)
    .eq("short_code", shortCode)
    .limit(1)
    .maybeSingle();
  if (error || !data) return null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const d = data as any;
  return {
    product_presentation_id: d.product_presentation_id,
    product_presentation_name: d.product_presentation_name,
    short_code: d.short_code,
    product_id: d.product_id,
    product_name: d.products?.product_name ?? "",
    bulk_quantity_equivalence: d.bulk_quantity_equivalence ?? null,
    sell_unit: d.sell_unit ?? null,
  };
};

export const deleteProductPresentation = async (id: string | number) => {
  const { error } = await supabase
    .from("product_presentations")
    .update({ deleted_at: new Date().toISOString() })
    .eq("product_presentation_id", id);

  if (error) {
    throw new Error(error.message);
  }

  return true;
};

// ─── RPC: create product + presentations in one transaction ──────────────────

export interface PresentationInput {
  product_presentation_name: string;
  short_code: number | null;
  bulk_quantity_equivalence: number | null;
  sell_type: SellType;
  sell_unit: SellUnit;
  auto_stock_calc: boolean;
}

export interface ProductInput {
  product_name: string;
  brand_id: number | null;
  category_id: number | null;
  sub_category_id: number | null;
  iva_id: number | null;
  barcode: number | null;
  product_description: string | null;
  observations: string | null;
  tags: string[] | null;
}

export const rpcCreateProductWithPresentations = async (
  product: ProductInput,
  presentations: PresentationInput[]
): Promise<number> => {
  const organizationId = await getOrganizationId();

  const { data, error } = await supabase.rpc("create_product_with_presentations", {
    p_organization_id: organizationId,
    p_product: product,
    p_presentations: presentations,
  });

  if (error) handleSupabaseError(error, entityConstraints);

  return data as number;
};

// ─── RPC: update product + presentations in one transaction ──────────────────

export interface PresentationUpsertInput extends PresentationInput {
  product_presentation_id?: number | null;
}

export const rpcUpdateProductWithPresentations = async (
  productId: number,
  product: ProductInput,
  presentations: PresentationUpsertInput[]
): Promise<void> => {
  const organizationId = await getOrganizationId();

  const { error } = await supabase.rpc("update_product_with_presentations", {
    p_product_id: productId,
    p_organization_id: organizationId,
    p_product: product,
    p_presentations: presentations,
  });

  if (error) handleSupabaseError(error, entityConstraints);
};

