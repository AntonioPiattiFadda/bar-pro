-- =============================================================================
-- RPC: update_product_with_presentations
-- Fecha: 2026-04-04
-- Descripción: Actualiza un producto y sus presentaciones en una sola
--   transacción. Para cada presentación en el array:
--     - Si tiene product_presentation_id → UPDATE
--     - Si no tiene product_presentation_id → INSERT (presentación nueva)
--   Si falla cualquier operación, Postgres hace rollback completo.
--
-- Parámetros:
--   p_product_id      int    — producto a actualizar
--   p_organization_id uuid   — organización del usuario autenticado
--   p_product         jsonb  — campos del producto (extensible sin cambiar la firma)
--   p_presentations   jsonb  — array de presentaciones (upsert)
-- =============================================================================

CREATE OR REPLACE FUNCTION public.update_product_with_presentations(
  p_product_id       int,
  p_organization_id  uuid,
  p_product          jsonb,
  p_presentations    jsonb DEFAULT '[]'::jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_pres            jsonb;
  v_presentation_id int;
  v_idx             int := 0;
BEGIN
  -- 1. Actualizar producto
  UPDATE public.products SET
    product_name        = p_product->>'product_name',
    brand_id            = NULLIF(p_product->>'brand_id',            '')::int,
    category_id         = NULLIF(p_product->>'category_id',         '')::int,
    sub_category_id     = NULLIF(p_product->>'sub_category_id',     '')::int,
    iva_id              = NULLIF(p_product->>'iva_id',              '')::int,
    barcode             = NULLIF(p_product->>'barcode',             '')::bigint,
    product_description = NULLIF(p_product->>'product_description', ''),
    observations        = NULLIF(p_product->>'observations',        ''),
    tags                = CASE
      WHEN (p_product->'tags') IS NULL OR (p_product->'tags') = 'null'::jsonb
      THEN NULL
      ELSE ARRAY(SELECT jsonb_array_elements_text(p_product->'tags'))
    END,
    updated_at          = now()
  WHERE product_id      = p_product_id
    AND organization_id = p_organization_id;

  -- 2. Upsert presentaciones en orden
  FOR v_pres IN
    SELECT value
    FROM jsonb_array_elements(p_presentations) WITH ORDINALITY AS t(value, ord)
    ORDER BY ord
  LOOP
    v_presentation_id := NULLIF(v_pres->>'product_presentation_id', '')::int;

    IF v_presentation_id IS NOT NULL THEN
      -- Actualizar presentación existente
      UPDATE public.product_presentations SET
        product_presentation_name = v_pres->>'product_presentation_name',
        short_code                = NULLIF(v_pres->>'short_code', '')::int,
        bulk_quantity_equivalence = NULLIF(v_pres->>'bulk_quantity_equivalence', '')::numeric,
        sell_type                 = (v_pres->>'sell_type')::public.sell_type,
        sell_unit                 = (v_pres->>'sell_unit')::public.sell_unit,
        auto_stock_calc           = COALESCE((v_pres->>'auto_stock_calc')::boolean, true),
        sort_order                = v_idx
      WHERE product_presentation_id = v_presentation_id
        AND organization_id         = p_organization_id;
    ELSE
      -- Insertar presentación nueva
      INSERT INTO public.product_presentations (
        organization_id,
        product_id,
        product_presentation_name,
        short_code,
        bulk_quantity_equivalence,
        sell_type,
        sell_unit,
        auto_stock_calc,
        sort_order,
        created_at
      ) VALUES (
        p_organization_id,
        p_product_id,
        v_pres->>'product_presentation_name',
        NULLIF(v_pres->>'short_code', '')::int,
        NULLIF(v_pres->>'bulk_quantity_equivalence', '')::numeric,
        (v_pres->>'sell_type')::public.sell_type,
        (v_pres->>'sell_unit')::public.sell_unit,
        COALESCE((v_pres->>'auto_stock_calc')::boolean, true),
        v_idx,
        now()
      );
    END IF;

    v_idx := v_idx + 1;
  END LOOP;
END;
$$;

ALTER FUNCTION public.update_product_with_presentations(int, uuid, jsonb, jsonb)
  OWNER TO postgres;

REVOKE ALL ON FUNCTION public.update_product_with_presentations(int, uuid, jsonb, jsonb)
  FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.update_product_with_presentations(int, uuid, jsonb, jsonb)
  TO authenticated;
