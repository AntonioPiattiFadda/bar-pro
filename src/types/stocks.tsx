import type { LotContainersStock } from "./lotContainersStock";

export type Stock = {
  stock_id: string;
  location_id: number | null;
  product_presentation_id: number | null;
  lot_id: number;

  quantity: number;
  over_sell_quantity: number | null;
  reserved_for_transferring_quantity: number | null;
  reserved_for_selling_quantity: number | null;

  min_notification: number | null;
  max_notification: number | null;


  lot_containers_stock?: LotContainersStock[];

  updated_at: string | null;
  created_at?: string | null;

  is_new?: boolean;
  has_to_compensate: boolean;
  has_over_sell?: boolean;
  is_compensation_checked?: boolean;
  quantity_to_compensate?: number;
};
