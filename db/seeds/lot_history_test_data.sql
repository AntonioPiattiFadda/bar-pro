-- =============================================================================
-- SEED: Historial completo de lote para LotHistory
-- =============================================================================
--
-- Este script simula el ciclo de vida completo de un lote y su derivado:
--
--   LOTE ORIGEN (ej: Pollo entero)
--     Día -20  → Lote creado, stock inicial 500 u.b.
--     Día -19  → Venta 20 u.b.
--     Día -17  → Venta 15 u.b.
--     Día -16  → Merma 10 u.b. (loc1)
--     Día -15  → Venta 30 u.b.
--     Día -13  → Venta 20 u.b.
--     Día -12  → *** Transformación: 30 u.b. de origen → 25 u.b. de resultado ***
--     Día -12  → Venta 10 u.b. (mismo día que la transformación)
--     Día -11  → Venta 35 u.b.
--     Día  -9  → Merma 15 u.b. (loc2)
--     Día  -8  → Venta 10 u.b.
--     Día  -5  → Venta 30 u.b.
--     Día  -4  → Merma  5 u.b. (loc1)
--     Día  -3  → Venta 20 u.b.
--     Día  -1  → Venta 20 u.b.
--     Stock restante: 170 (loc1) + 60 (loc2) = 230 u.b.
--     Balance: 500 - 210 ventas - 30 mermas - 30 transformación = 230 ✓
--
--   LOTE RESULTADO (ej: Pechuga)
--     Día -12  → Creado por la transformación, initial 25 u.b.
--     Día -11  → Venta 5 u.b.
--     Día -10  → Merma 2 u.b.
--     Día  -9  → Venta 8 u.b.
--     Día  -7  → Merma 3 u.b.
--     Día  -5  → Venta 5 u.b. (loc1)
--     Día  -1  → Venta 4 u.b.
--     Stock restante: 4 u.b. (loc1)
--     Balance: 25 - 17 ventas - 5 mermas = 3 ✓
--
-- INSTRUCCIONES:
--   1. Completá los 4 valores de la sección "CONFIGURACIÓN" más abajo
--   2. Pegá el script entero en el SQL Editor de Supabase y ejecutá
--   3. Al final revisá los NOTICE para ver los lot_id generados
--   4. Abrí el LotHistory del lot_id origen para ver el historial completo
--
-- =============================================================================

DO $$
DECLARE

    -- =========================================================================
    -- CONFIGURACIÓN — cambiá estos 4 valores antes de correr
    -- =========================================================================
    v_origin_product_id       bigint := 2;   -- producto origen  (ej: Pollo entero)
    v_origin_presentation_id  bigint := 2;   -- presentación origen (ej: Kg pollo)
    v_result_product_id       bigint := 41;   -- producto resultado (ej: Pechuga)
    v_result_presentation_id  bigint := 64;   -- presentación resultado (ej: Kg pechuga)
    -- =========================================================================

    -- referencias auto-detectadas
    v_loc1_id             bigint;
    v_loc2_id             bigint;
    v_org_id_text         text;
    v_org_id_uuid         uuid;
    v_user_id             uuid;

    -- lotes generados
    v_lot_origin_id       integer;
    v_lot_result_id       integer;

    -- auxiliar
    v_order_id            uuid;
    v_transformation_id   bigint;

BEGIN

    -- =========================================================================
    -- Detección automática de referencias existentes
    -- =========================================================================
    SELECT location_id INTO v_loc1_id
      FROM locations ORDER BY location_id LIMIT 1;

    SELECT location_id INTO v_loc2_id
      FROM locations ORDER BY location_id OFFSET 1 LIMIT 1;

    SELECT organization_id INTO v_org_id_text
      FROM lots WHERE organization_id IS NOT NULL LIMIT 1;

    SELECT organization_id INTO v_org_id_uuid
      FROM orders WHERE organization_id IS NOT NULL LIMIT 1;

    SELECT id INTO v_user_id
      FROM auth.users LIMIT 1;

    RAISE NOTICE '--- Referencias detectadas ---';
    RAISE NOTICE 'loc1=%, loc2=%, org_text=%, org_uuid=%, user=%',
        v_loc1_id, v_loc2_id, v_org_id_text, v_org_id_uuid, v_user_id;

    -- =========================================================================
    -- LIMPIEZA — borra todo lo relacionado al producto/presentación origen
    -- y al producto/presentación resultado antes de reinsertar
    -- =========================================================================
    RAISE NOTICE 'Limpiando datos previos...';

    -- Todos los lot_ids de ambos productos (sin filtrar por presentation)
    -- 1. order_items
    DELETE FROM order_items
     WHERE lot_id IN (
         SELECT lot_id FROM lots
          WHERE product_id = v_origin_product_id
             OR product_id = v_result_product_id
     );

    -- 2. Órdenes que van a quedar sin items (las referenciamos para limpiar sus FKs)
    -- client_transactions
    DELETE FROM client_transactions
     WHERE order_id IN (
         SELECT order_id FROM orders
          WHERE order_id NOT IN (SELECT DISTINCT order_id FROM order_items)
     );

    -- payments
    DELETE FROM payments
     WHERE order_id IN (
         SELECT order_id FROM orders
          WHERE order_id NOT IN (SELECT DISTINCT order_id FROM order_items)
     );

    -- 3. Órdenes que quedaron sin items
    DELETE FROM orders
     WHERE order_id NOT IN (SELECT DISTINCT order_id FROM order_items);

    -- 4. transformation_items (antes que stock, tiene FK hacia stock)
    DELETE FROM transformation_items
     WHERE lot_id IN (
         SELECT lot_id FROM lots
          WHERE product_id = v_origin_product_id
             OR product_id = v_result_product_id
     );

    -- 5. transformations que quedaron sin items
    DELETE FROM transformations
     WHERE transformation_id NOT IN (SELECT DISTINCT transformation_id FROM transformation_items);

    -- 6. stock_movements
    DELETE FROM stock_movements
     WHERE lot_id IN (
         SELECT lot_id FROM lots
          WHERE product_id = v_origin_product_id
             OR product_id = v_result_product_id
     );

    -- 7. stock
    DELETE FROM stock
     WHERE lot_id IN (
         SELECT lot_id FROM lots
          WHERE product_id = v_origin_product_id
             OR product_id = v_result_product_id
     );

    -- 8. lot_traces (FK hacia lots)
    DELETE FROM lot_traces
     WHERE lot_from_id IN (
         SELECT lot_id FROM lots
          WHERE product_id = v_origin_product_id
             OR product_id = v_result_product_id
     )
        OR lot_to_id IN (
         SELECT lot_id FROM lots
          WHERE product_id = v_origin_product_id
             OR product_id = v_result_product_id
     );

    -- 9. los lotes en sí
    DELETE FROM lots
     WHERE product_id = v_origin_product_id
        OR product_id = v_result_product_id;

    RAISE NOTICE 'Limpieza completa. Insertando datos nuevos...';

    -- =========================================================================
    -- LOTE ORIGEN — creado hace 20 días, stock inicial 500 u.b.
    -- =========================================================================
    INSERT INTO lots (
        product_id, product_presentation_id,
        initial_stock_quantity,
        is_sold_out, is_finished, is_expired,
        expiration_date_notification,
        productor_commission_type, purchasing_agent_commision_type,
        purchase_cost_per_unit, final_cost_per_unit,
        organization_id,
        created_at, updated_at
    ) VALUES (
        v_origin_product_id, v_origin_presentation_id,
        500,
        false, false, false, false,
        'NONE', 'NONE',
        50, 60,
        v_org_id_text,
        NOW() - INTERVAL '20 days', NOW() - INTERVAL '20 days'
    ) RETURNING lot_id INTO v_lot_origin_id;

    -- Stock actual del lote origen: 170 loc1 + 60 loc2 = 230 u.b.
    INSERT INTO stock (lot_id, location_id, quantity, organization_id)
    VALUES
        (v_lot_origin_id, v_loc1_id, 170, v_org_id_text),
        (v_lot_origin_id, v_loc2_id,  60, v_org_id_text);

    -- =========================================================================
    -- VENTAS del lote origen (10 días distintos, total 210 u.b.)
    -- =========================================================================

    -- Día -19: 20 u.b.
    INSERT INTO orders (order_id, order_number, order_status, organization_id,
                        subtotal, discount, tax, total_amount, created_at)
    VALUES (gen_random_uuid(), 9001, 'COMPLETED', v_org_id_uuid,
            2000, 0, 0, 2000, NOW() - INTERVAL '19 days')
    RETURNING order_id INTO v_order_id;
    INSERT INTO order_items (order_id, product_id, product_presentation_id,
                             quantity, qty_in_base_units, price, total,
                             status, lot_id, organization_id, created_at)
    VALUES (v_order_id, v_origin_product_id, v_origin_presentation_id,
            2, 20, 1000, 2000, 'COMPLETED',
            v_lot_origin_id, v_org_id_uuid, NOW() - INTERVAL '19 days');

    -- Día -17: 15 u.b.
    INSERT INTO orders (order_id, order_number, order_status, organization_id,
                        subtotal, discount, tax, total_amount, created_at)
    VALUES (gen_random_uuid(), 9002, 'COMPLETED', v_org_id_uuid,
            1500, 0, 0, 1500, NOW() - INTERVAL '17 days')
    RETURNING order_id INTO v_order_id;
    INSERT INTO order_items (order_id, product_id, product_presentation_id,
                             quantity, qty_in_base_units, price, total,
                             status, lot_id, organization_id, created_at)
    VALUES (v_order_id, v_origin_product_id, v_origin_presentation_id,
            1, 15, 1500, 1500, 'COMPLETED',
            v_lot_origin_id, v_org_id_uuid, NOW() - INTERVAL '17 days');

    -- Día -15: 30 u.b.
    INSERT INTO orders (order_id, order_number, order_status, organization_id,
                        subtotal, discount, tax, total_amount, created_at)
    VALUES (gen_random_uuid(), 9003, 'COMPLETED', v_org_id_uuid,
            3000, 0, 0, 3000, NOW() - INTERVAL '15 days')
    RETURNING order_id INTO v_order_id;
    INSERT INTO order_items (order_id, product_id, product_presentation_id,
                             quantity, qty_in_base_units, price, total,
                             status, lot_id, organization_id, created_at)
    VALUES (v_order_id, v_origin_product_id, v_origin_presentation_id,
            3, 30, 1000, 3000, 'COMPLETED',
            v_lot_origin_id, v_org_id_uuid, NOW() - INTERVAL '15 days');

    -- Día -13: 20 u.b.
    INSERT INTO orders (order_id, order_number, order_status, organization_id,
                        subtotal, discount, tax, total_amount, created_at)
    VALUES (gen_random_uuid(), 9004, 'COMPLETED', v_org_id_uuid,
            2000, 0, 0, 2000, NOW() - INTERVAL '13 days')
    RETURNING order_id INTO v_order_id;
    INSERT INTO order_items (order_id, product_id, product_presentation_id,
                             quantity, qty_in_base_units, price, total,
                             status, lot_id, organization_id, created_at)
    VALUES (v_order_id, v_origin_product_id, v_origin_presentation_id,
            2, 20, 1000, 2000, 'COMPLETED',
            v_lot_origin_id, v_org_id_uuid, NOW() - INTERVAL '13 days');

    -- Día -12: 10 u.b.  (mismo día que la transformación)
    INSERT INTO orders (order_id, order_number, order_status, organization_id,
                        subtotal, discount, tax, total_amount, created_at)
    VALUES (gen_random_uuid(), 9005, 'COMPLETED', v_org_id_uuid,
            1000, 0, 0, 1000, NOW() - INTERVAL '12 days')
    RETURNING order_id INTO v_order_id;
    INSERT INTO order_items (order_id, product_id, product_presentation_id,
                             quantity, qty_in_base_units, price, total,
                             status, lot_id, organization_id, created_at)
    VALUES (v_order_id, v_origin_product_id, v_origin_presentation_id,
            1, 10, 1000, 1000, 'COMPLETED',
            v_lot_origin_id, v_org_id_uuid, NOW() - INTERVAL '12 days');

    -- Día -11: 35 u.b.
    INSERT INTO orders (order_id, order_number, order_status, organization_id,
                        subtotal, discount, tax, total_amount, created_at)
    VALUES (gen_random_uuid(), 9006, 'COMPLETED', v_org_id_uuid,
            3500, 0, 0, 3500, NOW() - INTERVAL '11 days')
    RETURNING order_id INTO v_order_id;
    INSERT INTO order_items (order_id, product_id, product_presentation_id,
                             quantity, qty_in_base_units, price, total,
                             status, lot_id, organization_id, created_at)
    VALUES (v_order_id, v_origin_product_id, v_origin_presentation_id,
            3, 35, 1167, 3500, 'COMPLETED',
            v_lot_origin_id, v_org_id_uuid, NOW() - INTERVAL '11 days');

    -- Día -8: 10 u.b.
    INSERT INTO orders (order_id, order_number, order_status, organization_id,
                        subtotal, discount, tax, total_amount, created_at)
    VALUES (gen_random_uuid(), 9007, 'COMPLETED', v_org_id_uuid,
            1000, 0, 0, 1000, NOW() - INTERVAL '8 days')
    RETURNING order_id INTO v_order_id;
    INSERT INTO order_items (order_id, product_id, product_presentation_id,
                             quantity, qty_in_base_units, price, total,
                             status, lot_id, organization_id, created_at)
    VALUES (v_order_id, v_origin_product_id, v_origin_presentation_id,
            1, 10, 1000, 1000, 'COMPLETED',
            v_lot_origin_id, v_org_id_uuid, NOW() - INTERVAL '8 days');

    -- Día -5: 30 u.b.
    INSERT INTO orders (order_id, order_number, order_status, organization_id,
                        subtotal, discount, tax, total_amount, created_at)
    VALUES (gen_random_uuid(), 9008, 'COMPLETED', v_org_id_uuid,
            3000, 0, 0, 3000, NOW() - INTERVAL '5 days')
    RETURNING order_id INTO v_order_id;
    INSERT INTO order_items (order_id, product_id, product_presentation_id,
                             quantity, qty_in_base_units, price, total,
                             status, lot_id, organization_id, created_at)
    VALUES (v_order_id, v_origin_product_id, v_origin_presentation_id,
            3, 30, 1000, 3000, 'COMPLETED',
            v_lot_origin_id, v_org_id_uuid, NOW() - INTERVAL '5 days');

    -- Día -3: 20 u.b.
    INSERT INTO orders (order_id, order_number, order_status, organization_id,
                        subtotal, discount, tax, total_amount, created_at)
    VALUES (gen_random_uuid(), 9009, 'COMPLETED', v_org_id_uuid,
            2000, 0, 0, 2000, NOW() - INTERVAL '3 days')
    RETURNING order_id INTO v_order_id;
    INSERT INTO order_items (order_id, product_id, product_presentation_id,
                             quantity, qty_in_base_units, price, total,
                             status, lot_id, organization_id, created_at)
    VALUES (v_order_id, v_origin_product_id, v_origin_presentation_id,
            2, 20, 1000, 2000, 'COMPLETED',
            v_lot_origin_id, v_org_id_uuid, NOW() - INTERVAL '3 days');

    -- Día -1: 20 u.b.
    INSERT INTO orders (order_id, order_number, order_status, organization_id,
                        subtotal, discount, tax, total_amount, created_at)
    VALUES (gen_random_uuid(), 9010, 'COMPLETED', v_org_id_uuid,
            2000, 0, 0, 2000, NOW() - INTERVAL '1 day')
    RETURNING order_id INTO v_order_id;
    INSERT INTO order_items (order_id, product_id, product_presentation_id,
                             quantity, qty_in_base_units, price, total,
                             status, lot_id, organization_id, created_at)
    VALUES (v_order_id, v_origin_product_id, v_origin_presentation_id,
            2, 20, 1000, 2000, 'COMPLETED',
            v_lot_origin_id, v_org_id_uuid, NOW() - INTERVAL '1 day');

    -- =========================================================================
    -- MERMAS del lote origen (6 eventos)
    -- =========================================================================
    INSERT INTO stock_movements (
        lot_id, movement_type, quantity, qty_in_base_units,
        from_location_id, product_presentation_id,
        created_by, organization_id, created_at
    ) VALUES
        -- Día -18: 8 u.b. en loc1
        (v_lot_origin_id, 'WASTE', 1, 8,
         v_loc1_id, v_origin_presentation_id,
         v_user_id, v_org_id_uuid, NOW() - INTERVAL '18 days'),

        -- Día -16: 10 u.b. en loc1
        (v_lot_origin_id, 'WASTE', 1, 10,
         v_loc1_id, v_origin_presentation_id,
         v_user_id, v_org_id_uuid, NOW() - INTERVAL '16 days'),

        -- Día -14: 6 u.b. en loc2
        (v_lot_origin_id, 'WASTE', 1, 6,
         v_loc2_id, v_origin_presentation_id,
         v_user_id, v_org_id_uuid, NOW() - INTERVAL '14 days'),

        -- Día -9: 15 u.b. en loc2
        (v_lot_origin_id, 'WASTE', 2, 15,
         v_loc2_id, v_origin_presentation_id,
         v_user_id, v_org_id_uuid, NOW() - INTERVAL '9 days'),

        -- Día -6: 8 u.b. en loc1
        (v_lot_origin_id, 'WASTE', 1, 8,
         v_loc1_id, v_origin_presentation_id,
         v_user_id, v_org_id_uuid, NOW() - INTERVAL '6 days'),

        -- Día -4: 5 u.b. en loc1
        (v_lot_origin_id, 'WASTE', 1, 5,
         v_loc1_id, v_origin_presentation_id,
         v_user_id, v_org_id_uuid, NOW() - INTERVAL '4 days');

    -- =========================================================================
    -- TRANSFORMACIÓN — Día -12
    -- Origen:    30 u.b. de lote origen (pollo entero)
    -- Resultado: 25 u.b. de lote resultado (pechuga)
    -- =========================================================================

    -- Lote resultado (pechuga), creado por la transformación
    INSERT INTO lots (
        product_id, product_presentation_id,
        initial_stock_quantity,
        is_sold_out, is_finished, is_expired,
        expiration_date_notification,
        productor_commission_type, purchasing_agent_commision_type,
        final_cost_per_unit,
        organization_id,
        created_at, updated_at
    ) VALUES (
        v_result_product_id, v_result_presentation_id,
        25,
        false, false, false, false,
        'NONE', 'NONE',
        90,
        v_org_id_text,
        NOW() - INTERVAL '12 days', NOW() - INTERVAL '12 days'
    ) RETURNING lot_id INTO v_lot_result_id;

    -- Stock actual del lote resultado: 4 u.b. restantes
    INSERT INTO stock (lot_id, location_id, quantity, organization_id)
    VALUES (v_lot_result_id, v_loc1_id, 4, v_org_id_text);

    -- Transformación header
    INSERT INTO transformations (
        transformation_cost, notes,
        transformation_type,
        organization_id, created_by,
        created_at
    ) VALUES (
        500,
        'Desposte: pollo entero → pechuga',
        'TRANSFORMATION',
        v_org_id_uuid, v_user_id,
        NOW() - INTERVAL '12 days'
    ) RETURNING transformation_id INTO v_transformation_id;

    -- Transformation item: origen (lote pollo, consumido)
    INSERT INTO transformation_items (
        transformation_id, lot_id, is_origin,
        product_id, product_presentation_id,
        quantity, qty_in_base_units, bulk_quantity_equivalence,
        created_at
    ) VALUES (
        v_transformation_id, v_lot_origin_id, true,
        v_origin_product_id, v_origin_presentation_id,
        3, 30, 10,
        NOW() - INTERVAL '12 days'
    );

    -- Transformation item: resultado (lote pechuga, producido)
    INSERT INTO transformation_items (
        transformation_id, lot_id, is_origin,
        product_id, product_presentation_id,
        quantity, qty_in_base_units, bulk_quantity_equivalence,
        created_at
    ) VALUES (
        v_transformation_id, v_lot_result_id, false,
        v_result_product_id, v_result_presentation_id,
        25, 25, 1,
        NOW() - INTERVAL '12 days'
    );

    -- =========================================================================
    -- VENTAS del lote resultado / pechuga (4 días, total 17 u.b.)
    -- =========================================================================

    -- Día -11: 5 u.b.
    INSERT INTO orders (order_id, order_number, order_status, organization_id,
                        subtotal, discount, tax, total_amount, created_at)
    VALUES (gen_random_uuid(), 9011, 'COMPLETED', v_org_id_uuid,
            1500, 0, 0, 1500, NOW() - INTERVAL '11 days')
    RETURNING order_id INTO v_order_id;
    INSERT INTO order_items (order_id, product_id, product_presentation_id,
                             quantity, qty_in_base_units, price, total,
                             status, lot_id, organization_id, created_at)
    VALUES (v_order_id, v_result_product_id, v_result_presentation_id,
            5, 5, 300, 1500, 'COMPLETED',
            v_lot_result_id, v_org_id_uuid, NOW() - INTERVAL '11 days');

    -- Día -9: 8 u.b.
    INSERT INTO orders (order_id, order_number, order_status, organization_id,
                        subtotal, discount, tax, total_amount, created_at)
    VALUES (gen_random_uuid(), 9012, 'COMPLETED', v_org_id_uuid,
            2400, 0, 0, 2400, NOW() - INTERVAL '9 days')
    RETURNING order_id INTO v_order_id;
    INSERT INTO order_items (order_id, product_id, product_presentation_id,
                             quantity, qty_in_base_units, price, total,
                             status, lot_id, organization_id, created_at)
    VALUES (v_order_id, v_result_product_id, v_result_presentation_id,
            8, 8, 300, 2400, 'COMPLETED',
            v_lot_result_id, v_org_id_uuid, NOW() - INTERVAL '9 days');

    -- Día -5: 4 u.b.
    INSERT INTO orders (order_id, order_number, order_status, organization_id,
                        subtotal, discount, tax, total_amount, created_at)
    VALUES (gen_random_uuid(), 9013, 'COMPLETED', v_org_id_uuid,
            1200, 0, 0, 1200, NOW() - INTERVAL '5 days')
    RETURNING order_id INTO v_order_id;
    INSERT INTO order_items (order_id, product_id, product_presentation_id,
                             quantity, qty_in_base_units, price, total,
                             status, lot_id, organization_id, created_at)
    VALUES (v_order_id, v_result_product_id, v_result_presentation_id,
            4, 4, 300, 1200, 'COMPLETED',
            v_lot_result_id, v_org_id_uuid, NOW() - INTERVAL '5 days');

    -- Día -1: 4 u.b.
    INSERT INTO orders (order_id, order_number, order_status, organization_id,
                        subtotal, discount, tax, total_amount, created_at)
    VALUES (gen_random_uuid(), 9014, 'COMPLETED', v_org_id_uuid,
            1200, 0, 0, 1200, NOW() - INTERVAL '1 day')
    RETURNING order_id INTO v_order_id;
    INSERT INTO order_items (order_id, product_id, product_presentation_id,
                             quantity, qty_in_base_units, price, total,
                             status, lot_id, organization_id, created_at)
    VALUES (v_order_id, v_result_product_id, v_result_presentation_id,
            4, 4, 300, 1200, 'COMPLETED',
            v_lot_result_id, v_org_id_uuid, NOW() - INTERVAL '1 day');

    -- =========================================================================
    -- MERMAS del lote resultado / pechuga (2 eventos)
    -- =========================================================================
    INSERT INTO stock_movements (
        lot_id, movement_type, quantity, qty_in_base_units,
        from_location_id, product_presentation_id,
        created_by, organization_id, created_at
    ) VALUES
        -- Día -10: 2 u.b. en loc1
        (v_lot_result_id, 'WASTE', 2, 2,
         v_loc1_id, v_result_presentation_id,
         v_user_id, v_org_id_uuid, NOW() - INTERVAL '10 days'),

        -- Día -7: 3 u.b. en loc1
        (v_lot_result_id, 'WASTE', 3, 3,
         v_loc1_id, v_result_presentation_id,
         v_user_id, v_org_id_uuid, NOW() - INTERVAL '7 days');

    -- =========================================================================
    -- Resumen final
    -- =========================================================================
    RAISE NOTICE '';
    RAISE NOTICE '============================================';
    RAISE NOTICE 'LOTE ORIGEN  (pollo)   → lot_id = %', v_lot_origin_id;
    RAISE NOTICE 'LOTE RESULTADO (pechuga) → lot_id = %', v_lot_result_id;
    RAISE NOTICE 'Abrir LotHistory con lot_id = % para ver el historial completo', v_lot_origin_id;
    RAISE NOTICE '============================================';

END $$;
