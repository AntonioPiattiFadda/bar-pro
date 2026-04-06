import type { Lot } from "./lots";
import type { ProductPresentation } from "./productPresentation";

export type SellMeasurementMode = "QUANTITY" | "WEIGHT";

export interface Product {
  // DB columns
  product_id?: number;
  organization_id?: string;
  product_name: string;
  short_code?: number | null;
  barcode?: number | null;
  product_description?: string | null;
  observations?: string | null;
  tags?: string[] | null;
  category_id?: number | null;
  sub_category_id?: number | null;
  brand_id?: number | null;
  iva_id?: number | null;
  public_image_id?: number | null;
  created_at?: string | null;
  updated_at?: string | null;
  deleted_at?: string | null;

  // Joined / virtual fields
  public_image_src?: string | null;
  product_presentations?: ProductPresentation[];
  lots?: Lot[];
  nameAndCode?: {
    name: string;
    short_code: number | null;
  };
  public_images?: {
    public_image_src: string;
  };
  categories?: {
    category_name: string;
  };
  sub_categories?: {
    sub_category_name: string;
  };
  brands?: {
    brand_name: string;
  };
}


