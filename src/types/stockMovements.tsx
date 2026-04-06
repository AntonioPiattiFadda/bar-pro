export type StockMovement = {
  organization_id?: string;

  stock_movement_id?: string;
  lot_id: number;
  stock_id: string;
  movement_type: "TRANSFER" | "WASTE" | "RETURN";
  quantity: number | null;
  qty_in_base_units: number | null;
  product_presentation_id: number | null;
  from_location_id: number | null;
  to_location_id: number | null;
  should_notify_owner: boolean;
  created_by: string | null;
  lot_containers_to_move?: { quantity: number } | null;
  created_at?: string | null;
};
