import type { LotExtraCost } from "@/types/lotExtraCosts";
import type { LoadOrderUnit } from "@/types/loadOrders";
import type { LotContainersStock } from "@/types/lotContainersStock";
import type { Lot } from "@/types/lots";
import type { Stock } from "@/types/stocks";
import { getUnassignedStock } from "@/utils/stock";

export const adaptLoadOrderForSubmission = (
  lots: Lot[],
  stock: Stock[],
  lotContainersStock: LotContainersStock[],
  lotsExtraCosts: Pick<LotExtraCost, "extra_cost_preset_id" | "extra_cost_name" | "cost_per_unit">[][] = [],
): LoadOrderUnit[] => {

  return lots.map((lot, index) => {
    const lotStock = stock.filter((s) => s.lot_id === lot.lot_id);
    const lotContainersStockFiltered = lotContainersStock.filter((lcs) => lcs.lot_id === lot.lot_id);
    const unassignedStock = getUnassignedStock(lot, lotStock);
    if (unassignedStock) lotStock.push(unassignedStock as Stock);

    return {
      lot,
      stocks: lotStock,
      lot_containers_stock: lotContainersStockFiltered,
      extra_costs: lotsExtraCosts[index] ?? [],
    };
  });

};
