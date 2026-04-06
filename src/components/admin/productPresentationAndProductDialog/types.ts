// src/components/admin/productPresentation/types.ts
import type { SellType, SellUnit } from "@/types";

export interface PresentationFormData {
  // undefined means "new" (no id yet), number means "existing"
  product_presentation_id: number | undefined;
  framerMotionAnimationId: string;
  sort_order: number;
  product_presentation_name: string;
  short_code: number | null;
  sell_unit: SellUnit;
  sell_type: SellType;
  bulk_quantity_equivalence: number | null;
  auto_stock_calc: boolean;
}

export interface ProductPresentationFormValues {
  // Product fields
  product_name: string;
  brand_id: number | null;
  category_id: number | null;
  sub_category_id: number | null;
  iva_id: number | null;
  // Advanced
  barcode: number | null;
  product_description: string | null;
  observations: string | null;
  tags: string[] | null;
  // Presentations
  presentations: PresentationFormData[];
}

export const defaultPresentation = (): PresentationFormData => ({
  product_presentation_id: undefined,
  framerMotionAnimationId: crypto.randomUUID(),
  sort_order: 0,
  product_presentation_name: "",
  short_code: null,
  sell_unit: "BY_UNIT",
  sell_type: "MINOR",
  bulk_quantity_equivalence: null,
  auto_stock_calc: true,
});

export const defaultFormValues = (): ProductPresentationFormValues => ({
  product_name: "",
  brand_id: null,
  category_id: null,
  sub_category_id: null,
  iva_id: null,
  barcode: null,
  product_description: null,
  observations: null,
  tags: null,
  presentations: [defaultPresentation()],
});
