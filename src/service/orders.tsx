import { supabase } from ".";
import { getOrganizationId } from "./profiles";

export const getDailySalesLast30Days = async () => {
  const organizationId = await getOrganizationId();
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();

  const [{ data: soldData, error: soldError }, { data: wasteData, error: wasteError }] =
    await Promise.all([
      supabase
        .from("order_items")
        .select("created_at, total, qty_in_base_units, lots(final_cost_per_unit)")
        .eq("organization_id", organizationId)
        .eq("status", "COMPLETED")
        .gte("created_at", since),
      supabase
        .from("stock_movements")
        .select("created_at, qty_in_base_units, lots(final_cost_per_unit)")
        .eq("organization_id", organizationId)
        .eq("movement_type", "WASTE")
        .gte("created_at", since),
    ]);

  if (soldError) throw new Error(soldError.message);
  if (wasteError) throw new Error(wasteError.message);

  const byDay: Record<string, { sales: number; cost: number }> = {};

  for (const item of soldData ?? []) {
    const day = item.created_at.split("T")[0];
    if (!byDay[day]) byDay[day] = { sales: 0, cost: 0 };

    byDay[day].sales += Number(item.total ?? 0);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const costPerUnit: number | null = (item.lots as any)?.final_cost_per_unit ?? null;
    if (costPerUnit !== null && item.qty_in_base_units != null) {
      byDay[day].cost += costPerUnit * item.qty_in_base_units;
    }
  }

  for (const waste of wasteData ?? []) {
    const day = waste.created_at.split("T")[0];
    if (!byDay[day]) byDay[day] = { sales: 0, cost: 0 };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const costPerUnit: number | null = (waste.lots as any)?.final_cost_per_unit ?? null;
    if (costPerUnit !== null && waste.qty_in_base_units != null) {
      byDay[day].cost += costPerUnit * waste.qty_in_base_units;
    }
  }

  return Object.entries(byDay)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, { sales, cost }]) => ({
      date,
      sales,
      cost: cost > 0 ? Math.round(cost) : null,
    }));
};