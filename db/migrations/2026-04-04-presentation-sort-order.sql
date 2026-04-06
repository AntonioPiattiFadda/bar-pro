-- Add sort_order to product_presentations for user-defined ordering
ALTER TABLE product_presentations
  ADD COLUMN IF NOT EXISTS sort_order integer NOT NULL DEFAULT 0;
