export type PriceLogicType = "QUANTITY_DISCOUNT" | "SPECIAL" | "LIMITED_OFFER";

export type DisabledPrice = {
  id?: number;
  price_id: number;
  location_id: number;
  organization_id?: string;
  created_at?: string;
};

export type EnabledPriceClient = {
  id?: number;
  price_id: number;
  client_id: string;
  organization_id?: string;
  created_at?: string;
};

export type Price = {
  price_id?: number;
  location_id: number | null;
  price_number: number;
  product_presentation_id: number;
  organization_id?: string;

  price: number;
  qty_per_price: number;
  profit_percentage: number;

  logic_type: PriceLogicType;
  observations: string | null;

  valid_from: string | null;
  valid_until: string | null;
  created_at?: string;
  updated_at?: string | null;

  enabled_prices_clients?: { client_id: string }[]; // Only populated for SPECIAL prices; empty = all clients

  is_new?: boolean; // Para identificar precios nuevos que aún no están en la base de datos
};
