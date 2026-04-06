-- Fix: add_stock RPC no propagaba organization_id a lots ni stock
-- Fecha: 2026-03-29
-- Ver: docs/bugs/2026-03-29-lots-stock-organization-id-null.md

-- 1. Corregir el RPC
CREATE OR REPLACE FUNCTION "public"."add_stock"(
  "p_lot" "jsonb",
  "p_stocks" "jsonb",
  "p_lot_containers_location" "jsonb",
  "p_organization_id" "uuid"
) RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare
    v_lot_id         bigint;
    v_result         jsonb := '{}'::jsonb;
    v_checked        jsonb;
    v_lot_checked    jsonb;
    v_stocks_checked jsonb;
    v_lc_checked     jsonb;
begin
    if exists (
        select 1 from jsonb_array_elements(p_stocks) s
        where coalesce((s->>'has_to_compensate')::boolean, false) = true
    ) then
        v_checked := public.compensate_over_sell_lots(
            p_lot, p_stocks, p_lot_containers_location, p_organization_id
        );
    else
        v_checked := jsonb_build_object(
            'lot',                    p_lot,
            'stocks',                 p_stocks,
            'lot_containers_location', p_lot_containers_location,
            'continue',               true
        );
    end if;

    if (v_checked->>'continue')::boolean is not true then
        return jsonb_build_object('lot_id', null, 'skipped', true);
    end if;

    v_lot_checked    := v_checked->'lot';
    v_stocks_checked := v_checked->'stocks';
    v_lc_checked     := v_checked->'lot_containers_location';

    insert into lots (
        organization_id,
        load_order_id,
        product_id,
        expiration_date,
        expiration_date_notification,
        provider_id,
        initial_stock_quantity,
        purchase_cost_per_unit,
        download_cost_per_unit,
        delivery_cost_per_unit,
        extra_cost_per_unit,
        final_cost_per_unit,
        is_sold_out,
        is_expired,
        created_at
    )
    values (
        p_organization_id,
        nullif(v_lot_checked->>'load_order_id', '')::bigint,
        (v_lot_checked->>'product_id')::bigint,
        nullif(v_lot_checked->>'expiration_date', '')::timestamptz,
        (v_lot_checked->>'expiration_date_notification')::boolean,
        nullif(v_lot_checked->>'provider_id', '')::bigint,
        (v_lot_checked->>'initial_stock_quantity')::numeric,
        (v_lot_checked->>'purchase_cost_per_unit')::numeric,
        (v_lot_checked->>'download_cost_per_unit')::numeric,
        (v_lot_checked->>'delivery_cost_per_unit')::numeric,
        (v_lot_checked->>'extra_cost_per_unit')::numeric,
        (v_lot_checked->>'final_cost_per_unit')::numeric,
        false,
        false,
        now()
    )
    returning lot_id into v_lot_id;

    insert into stock (
        organization_id,
        lot_id,
        location_id,
        quantity,
        min_notification,
        max_notification,
        reserved_for_transferring_quantity,
        reserved_for_selling_quantity,
        created_at
    )
    select
        p_organization_id,
        v_lot_id,
        nullif(s->>'location_id', '')::bigint,
        (s->>'quantity')::numeric,
        (s->>'min_notification')::numeric,
        (s->>'max_notification')::numeric,
        (s->>'reserved_for_transferring_quantity')::numeric,
        (s->>'reserved_for_selling_quantity')::numeric,
        now()
    from jsonb_array_elements(v_stocks_checked) s;

    with tmp_lc as (
      select
        (lc->>'lot_container_id')::bigint      as lot_container_id,
        nullif(lc->>'location_id', '')::bigint as location_id,
        (lc->>'quantity')::numeric             as quantity,
        nullif(lc->>'client_id', '')::uuid     as client_id,
        nullif(lc->>'provider_id', '')::bigint as provider_id
      from jsonb_array_elements(v_lc_checked) lc
    )
    insert into lot_containers_stock (
        organization_id, stock_id, lot_container_id,
        quantity, created_at, location_id, client_id, provider_id
    )
    select
        p_organization_id,
        (
            select s.stock_id from stock s
            where s.lot_id = v_lot_id
              and coalesce(s.location_id, -1) = coalesce(lc.location_id, -1)
            limit 1
        ),
        lc.lot_container_id,
        lc.quantity,
        now(),
        lc.location_id,
        lc.client_id,
        lc.provider_id
    from tmp_lc lc;

    return jsonb_build_object('lot_id', v_lot_id);

exception
    when others then raise;
end;
$$;


-- 2. Reparar registros existentes con organization_id NULL
--    Reemplazar 'TU-ORG-UUID' con el UUID real de la organización
UPDATE lots SET organization_id = 'TU-ORG-UUID' WHERE organization_id IS NULL;
UPDATE stock SET organization_id = 'TU-ORG-UUID' WHERE organization_id IS NULL;
