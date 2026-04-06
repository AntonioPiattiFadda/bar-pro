import type { MovementStatus } from ".";

export type LotContainersStock = {
  organization_id: string;

  lot_container_stock_id: number;
  lot_container_id: number | null;
  quantity: number | null;
  created_at: string | null;
  client_id: string | null;
  provider_id: number | null;
  updated_at?: string | null;
  deleted_at?: string | null;

  location_id: number | null;

  location_name?: string | null;

  lot_container_name?: string | null;
  transfer_order_item_id?: number | null;
  lot_container_status: MovementStatus | null;


  lot_id?: number | null;
};
