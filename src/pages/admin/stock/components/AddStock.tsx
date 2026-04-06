import { useMutation } from "@tanstack/react-query";
import { useInvalidateStockQueries } from "@/hooks/useInvalidateStockQueries";
import type { Lot } from "@/types/lots";
import type { LotExtraCost } from "@/types/lotExtraCosts";
import { createLot } from "@/service/lots";
import { AddLotBtn } from "./lotBtns/addLotBtn";
import type { Stock } from "@/types/stocks";
import type { LotContainersStock } from "@/types/lotContainersStock";
import { getUnassignedStock } from "@/utils/stock";
import { toast } from "sonner";

const AddStock = () => {
    const invalidateStock = useInvalidateStockQueries();

    const createLotMutation = useMutation({
        mutationFn: async (data: {
            lot: Lot;
            stock: Stock[];
            lotContainersStock: LotContainersStock[];
            extraCosts: Pick<LotExtraCost, "extra_cost_preset_id" | "extra_cost_name" | "cost_per_unit">[];
        }) => {

            const unassignedStock = getUnassignedStock(data.lot, data.stock);

            if (unassignedStock) {
                // NOTE Aca estoy omitiendo el stock_id, pero no se si es correcto
                data.stock.push(unassignedStock as Stock);
            }

            return await createLot(data.lot, data.stock, data.lotContainersStock, data.extraCosts);
        },
        onSuccess: () => {
            invalidateStock();
            toast.success("Lote creado correctamente");
        },
        onError: (error) => {
            const errorMessage =
                typeof error === "object" && error !== null && "message" in error
                    ? String((error as { message?: unknown }).message)
                    : "Error desconocido";
            toast.error("Error al crear el remito: " + errorMessage);
        },
    });

    const handleCreateLot = (lot: Lot, stock: Stock[], lotContainersStock: LotContainersStock[], extraCosts: Pick<LotExtraCost, "extra_cost_preset_id" | "extra_cost_name" | "cost_per_unit">[]) => {
        createLotMutation.mutate({ lot, stock, lotContainersStock, extraCosts });
    }

    return (
        <AddLotBtn
            onAddElement={handleCreateLot}
            loading={createLotMutation.isLoading}
        />

    )
}

export default AddStock