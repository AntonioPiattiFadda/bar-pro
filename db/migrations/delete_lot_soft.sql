-- Migration: add deleted_at to stock and lot_extra_costs
ALTER TABLE stock ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ NULL;
ALTER TABLE lot_extra_costs ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ NULL;

-- RPC: delete_lot
-- Soft-deletes a lot and its associated stock and extra costs.
-- Raises an exception if the lot has order_items or transformation_items.
CREATE OR REPLACE FUNCTION delete_lot(p_lot_id BIGINT)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM order_items WHERE lot_id = p_lot_id LIMIT 1) THEN
    RAISE EXCEPTION 'No se puede eliminar el lote porque tiene ventas asociadas';
  END IF;

  IF EXISTS (SELECT 1 FROM transformation_items WHERE lot_id = p_lot_id LIMIT 1) THEN
    RAISE EXCEPTION 'No se puede eliminar el lote porque tiene transformaciones asociadas';
  END IF;

  UPDATE lot_extra_costs SET deleted_at = NOW() WHERE lot_id = p_lot_id AND deleted_at IS NULL;
  UPDATE stock SET deleted_at = NOW() WHERE lot_id = p_lot_id AND deleted_at IS NULL;
  UPDATE lots SET deleted_at = NOW() WHERE lot_id = p_lot_id AND deleted_at IS NULL;
END;
$$;
