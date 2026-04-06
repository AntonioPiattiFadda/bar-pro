import type { StockMovement } from "@/types/stockMovements";
import { getUserId, supabase } from ".";
import { getOrganizationId } from "./profiles";


export const createWasteStockMovement = async (formData: Omit<StockMovement, "stock_movement_id">) => {
    const organizationId = await getOrganizationId();
    //TODO Agregar el organization_id al llamado y el stock id a la lot_containers_location nueva


    const { data: stockMovementData, error: stockMovementError } = await supabase
        .rpc("create_stock_movement_waste", {
            p_organization_id: organizationId,
            p_lot_id: formData?.lot_id,
            p_stock_id: formData?.stock_id,
            p_movement_type: formData?.movement_type,
            p_quantity: formData?.quantity,
            p_qty_in_base_units: formData?.qty_in_base_units,
            p_product_presentation_id: formData?.product_presentation_id,
            p_from_location_id: formData?.from_location_id ?? null,
            p_to_location_id: formData?.to_location_id ?? null,
            p_should_notify_owner: formData?.should_notify_owner ?? false,
            p_created_by: formData?.created_by ?? null,
        });


    if (stockMovementError) {
        throw new Error(stockMovementError.message);
    }

    return stockMovementData;
};

export const getStockSalesHistory = async (lotId: number) => {
    const { data, error } = await supabase
        .rpc("get_stock_sales_history", {
            p_product_id: null,
            p_lot_id: lotId
        });

    if (error) console.error(error);

    return data;
}

export const getSalesHistoryByProductOrLot = async (lotId: number) => {
    const { data, error } = await supabase
        .rpc("get_sales_history_by_product_or_lots", {
            p_product_id: null,
            p_lot_id: lotId
        });


    if (error) console.error(error);

    return data;
}


export const assignStock = async (fromStockData: {
    stock_id: string;
}, stockMovement: Omit<StockMovement, "stock_movement_id" | "should_notify_owner" | "lot_containers_to_move" | "created_at" | "created_by">) => {

    const userId = await getUserId();
    const organizationId = await getOrganizationId();

    const { data: assignedStockData, error: assignedStockError } = await supabase
        .rpc("assign_stock_to_location", {
            p_from_stock_data: {
                stock_id: fromStockData.stock_id,
            },
            p_stock_movement: {
                quantity: stockMovement.quantity,
                to_location_id: stockMovement.to_location_id,
                product_presentation_id: stockMovement.product_presentation_id,
                created_by: userId,
                organization_id: organizationId,
            },
        });

    if (assignedStockError) {
        throw new Error(assignedStockError.message);
    }

    return assignedStockData;
}