-- =============================================================================
-- RPC: create_product_with_presentations
-- Fecha: 2026-04-04
-- Descripción: Inserta un producto y todas sus presentaciones en una sola
--   transacción. Si falla cualquier insert, Postgres hace rollback completo
--   evitando productos sin presentaciones o presentaciones huérfanas.
--
-- Parámetros:
--   p_organization_id  uuid   — organización del usuario autenticado
--   p_product          jsonb  — campos del producto (extensible sin cambiar la firma)
--   p_presentations    jsonb  — array de presentaciones a crear
--
-- Retorna: product_id del producto creado (int)
-- =============================================================================

CREATE OR REPLACE FUNCTION public.create_product_with_presentations(
  p_organization_id  uuid,
  p_product          jsonb,
  p_presentations    jsonb DEFAULT '[]'::jsonb
)
RETURNS int
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_product_id int;
  v_pres       jsonb;
  v_idx        int := 0;
BEGIN
  -- 1. Insertar producto
  INSERT INTO public.products (
    organization_id,
    product_name,
    brand_id,
    category_id,
    sub_category_id,
    iva_id,
    barcode,
    product_description,
    observations,
    tags,
    short_code,
    public_image_id,
    allow_stock_control,
    lot_control,
    created_at,
    updated_at
  ) VALUES (
    p_organization_id,
    p_product->>'product_name',
    NULLIF(p_product->>'brand_id',            '')::int,
    NULLIF(p_product->>'category_id',         '')::int,
    NULLIF(p_product->>'sub_category_id',     '')::int,
    NULLIF(p_product->>'iva_id',              '')::int,
    NULLIF(p_product->>'barcode',             '')::bigint,
    NULLIF(p_product->>'product_description', ''),
    NULLIF(p_product->>'observations',        ''),
    CASE WHEN (p_product->'tags') IS NULL OR (p_product->'tags') = 'null'::jsonb
         THEN NULL
         ELSE ARRAY(SELECT jsonb_array_elements_text(p_product->'tags')) END,
    NULL,   -- short_code
    NULL,   -- public_image_id
    false,  -- allow_stock_control
    false,  -- lot_control
    now(),
    now()
  )
  RETURNING product_id INTO v_product_id;

  -- 2. Insertar presentaciones en orden
  FOR v_pres IN
    SELECT value
    FROM jsonb_array_elements(p_presentations) WITH ORDINALITY AS t(value, ord)
    ORDER BY ord
  LOOP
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
      v_product_id,
      v_pres->>'product_presentation_name',
      NULLIF(v_pres->>'short_code', '')::int,
      NULLIF(v_pres->>'bulk_quantity_equivalence', '')::numeric,
      (v_pres->>'sell_type')::public.sell_type,
      (v_pres->>'sell_unit')::public.sell_unit,
      COALESCE((v_pres->>'auto_stock_calc')::boolean, true),
      v_idx,
      now()
    );
    v_idx := v_idx + 1;
  END LOOP;

  RETURN v_product_id;
END;
$$;

ALTER FUNCTION public.create_product_with_presentations(uuid, jsonb, jsonb)
  OWNER TO postgres;

REVOKE ALL ON FUNCTION public.create_product_with_presentations(uuid, jsonb, jsonb)
  FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.create_product_with_presentations(uuid, jsonb, jsonb)
  TO authenticated;
