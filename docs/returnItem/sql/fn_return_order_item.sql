-- =============================================================================
-- FUNCIÓN: return_order_item
-- Archivo: docs/sql/fn_return_order_item.sql
--
-- Operación atómica que maneja los 4 tipos de devolución de un ítem de
-- pedido de delivery. Llamada desde el frontend vía:
--   supabase.rpc('return_order_item', { ... })
--
-- Parámetros:
--   p_order_item_id  UUID     — ítem a devolver
--   p_return_type    TEXT     — 'PENDING' | 'WASTE' | 'RETURN' | 'EXCHANGE'
--   p_lot_id_new     INTEGER  — solo para EXCHANGE: lote nuevo a asignar
--   p_observation    TEXT     — nota opcional del usuario
--   p_payment_method TEXT     — método de reembolso (solo WASTE y RETURN)
--
-- Pre-condiciones:
--   - El ítem existe y pertenece a una orden de delivery
--   - El ítem NO está en status RETURNED ni CANCELLED
--   - Para EXCHANGE: el lote nuevo tiene stock suficiente en la misma ubicación
--
-- Efectos por tipo:
--   PENDING  → status = PENDING_RETURN (sin movimiento de stock ni pago)
--   WASTE    → status = RETURNED + stock_movement WASTE + payment OUT
--   RETURN   → status = RETURNED + stock restaurado + stock_movement RETURN + payment OUT
--   EXCHANGE → status = RETURNED + stock restaurado en lote viejo
--              + stock deducido en lote nuevo + nuevo order_item COMPLETED
-- =============================================================================

CREATE OR REPLACE FUNCTION return_order_item(
    p_order_item_id  UUID,
    p_return_type    TEXT,
    p_lot_id_new     INTEGER DEFAULT NULL,
    p_observation    TEXT    DEFAULT NULL,
    p_payment_method TEXT    DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_item          RECORD;
    v_order         RECORD;
    v_new_stock_id  UUID;
    v_new_stock_qty NUMERIC;
BEGIN

    -- -------------------------------------------------------------------------
    -- 1. Cargar datos del ítem y de su orden
    -- -------------------------------------------------------------------------
    SELECT
        oi.order_item_id,
        oi.order_id,
        oi.lot_id,
        oi.stock_id,
        oi.location_id,
        oi.quantity,
        oi.qty_in_base_units,
        oi.price,
        oi.logic_type,
        oi.subtotal,
        oi.discount,
        oi.tax,
        oi.total,
        oi.status,
        oi.product_id,
        oi.product_presentation_id,
        oi.item_type,
        oi.sell_unit,
        oi.organization_id
    INTO v_item
    FROM order_items oi
    WHERE oi.order_item_id = p_order_item_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'order_item_id % no encontrado', p_order_item_id;
    END IF;

    SELECT
        o.terminal_session_id,
        o.client_id
    INTO v_order
    FROM orders o
    WHERE o.order_id = v_item.order_id;

    -- -------------------------------------------------------------------------
    -- 2. Guard: no se puede devolver un ítem ya devuelto o cancelado
    -- -------------------------------------------------------------------------
    IF v_item.status IN ('RETURNED', 'CANCELLED') THEN
        RAISE EXCEPTION 'El ítem % no puede ser devuelto (status actual: %)',
            p_order_item_id, v_item.status;
    END IF;

    -- -------------------------------------------------------------------------
    -- 3. Lógica por tipo de devolución
    -- -------------------------------------------------------------------------

    IF p_return_type = 'PENDING' THEN
        -- Solo marcar como pendiente de devolución, sin tocar stock ni pagos
        UPDATE order_items
        SET status      = 'PENDING_RETURN',
            observation = p_observation
        WHERE order_item_id = p_order_item_id;


    ELSIF p_return_type = 'WASTE' THEN
        -- El producto NO vuelve al stock (se registra como merma)

        UPDATE order_items
        SET status      = 'RETURNED',
            observation = p_observation
        WHERE order_item_id = p_order_item_id;

        -- Movimiento de stock tipo WASTE (solo auditoría, stock no se restaura)
        INSERT INTO stock_movements (
            lot_id,
            stock_id,
            movement_type,
            quantity,
            qty_in_base_units,
            product_presentation_id,
            from_location_id,
            to_location_id,
            organization_id
        ) VALUES (
            v_item.lot_id,
            v_item.stock_id,
            'WASTE',
            v_item.quantity,
            v_item.qty_in_base_units,
            v_item.product_presentation_id,
            v_item.location_id,
            NULL,
            v_item.organization_id
        );

        -- Pago de reembolso hacia el cliente (OUT)
        INSERT INTO payments (
            order_id,
            payment_method,
            amount,
            payment_type,
            payment_direction,
            terminal_session_id,
            client_id,
            provider_id,
            organization_id
        ) VALUES (
            v_item.order_id,
            p_payment_method,
            v_item.total,
            'ORDER_RETURN',
            'OUT',
            v_order.terminal_session_id,
            v_order.client_id,
            NULL,
            v_item.organization_id
        );


    ELSIF p_return_type = 'RETURN' THEN
        -- El producto vuelve al stock del lote original

        UPDATE order_items
        SET status      = 'RETURNED',
            observation = p_observation
        WHERE order_item_id = p_order_item_id;

        -- Restaurar stock: suma quantity y reduce la reserva de venta
        UPDATE stock
        SET quantity = quantity + v_item.qty_in_base_units,
            reserved_for_selling_quantity = GREATEST(
                0,
                COALESCE(reserved_for_selling_quantity, 0) - v_item.qty_in_base_units
            )
        WHERE stock_id = v_item.stock_id;

        -- Si el lote estaba marcado como agotado, reactivarlo
        UPDATE lots
        SET is_sold_out = FALSE
        WHERE lot_id = v_item.lot_id AND is_sold_out = TRUE;

        -- Movimiento de stock tipo RETURN (documenta la restitución)
        -- from_location_id = NULL porque el stock "llega" a to_location_id
        INSERT INTO stock_movements (
            lot_id,
            stock_id,
            movement_type,
            quantity,
            qty_in_base_units,
            product_presentation_id,
            from_location_id,
            to_location_id,
            organization_id
        ) VALUES (
            v_item.lot_id,
            v_item.stock_id,
            'RETURN',
            v_item.quantity,
            v_item.qty_in_base_units,
            v_item.product_presentation_id,
            NULL,
            v_item.location_id,
            v_item.organization_id
        );

        -- Pago de reembolso hacia el cliente (OUT)
        INSERT INTO payments (
            order_id,
            payment_method,
            amount,
            payment_type,
            payment_direction,
            terminal_session_id,
            client_id,
            provider_id,
            organization_id
        ) VALUES (
            v_item.order_id,
            p_payment_method,
            v_item.total,
            'ORDER_RETURN',
            'OUT',
            v_order.terminal_session_id,
            v_order.client_id,
            NULL,
            v_item.organization_id
        );


    ELSIF p_return_type = 'EXCHANGE' THEN
        -- El ítem se intercambia por el mismo producto de otro lote.
        -- Sin reembolso (intercambio neutro al mismo precio).

        IF p_lot_id_new IS NULL THEN
            RAISE EXCEPTION 'p_lot_id_new es requerido para el tipo EXCHANGE';
        END IF;

        IF p_lot_id_new = v_item.lot_id THEN
            RAISE EXCEPTION 'El lote nuevo debe ser diferente al lote original';
        END IF;

        -- Buscar stock del lote nuevo en la misma ubicación
        SELECT s.stock_id, s.quantity
        INTO v_new_stock_id, v_new_stock_qty
        FROM stock s
        WHERE s.lot_id = p_lot_id_new
          AND s.location_id = v_item.location_id;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'No existe stock para el lote % en la ubicación %',
                p_lot_id_new, v_item.location_id;
        END IF;

        -- Validar stock suficiente en el lote nuevo
        IF v_new_stock_qty < v_item.qty_in_base_units THEN
            RAISE EXCEPTION 'Stock insuficiente en lote % (disponible: %, requerido: %)',
                p_lot_id_new, v_new_stock_qty, v_item.qty_in_base_units;
        END IF;

        -- Marcar ítem original como devuelto
        UPDATE order_items
        SET status      = 'RETURNED',
            observation = p_observation
        WHERE order_item_id = p_order_item_id;

        -- Restaurar stock en el lote original
        UPDATE stock
        SET quantity = quantity + v_item.qty_in_base_units,
            reserved_for_selling_quantity = GREATEST(
                0,
                COALESCE(reserved_for_selling_quantity, 0) - v_item.qty_in_base_units
            )
        WHERE stock_id = v_item.stock_id;

        -- Descontar stock del lote nuevo
        UPDATE stock
        SET quantity = quantity - v_item.qty_in_base_units,
            reserved_for_selling_quantity = COALESCE(reserved_for_selling_quantity, 0) + v_item.qty_in_base_units
        WHERE stock_id = v_new_stock_id;

        -- Movimiento de stock RETURN en el lote original (documenta la restitución)
        INSERT INTO stock_movements (
            lot_id,
            stock_id,
            movement_type,
            quantity,
            qty_in_base_units,
            product_presentation_id,
            from_location_id,
            to_location_id,
            organization_id
        ) VALUES (
            v_item.lot_id,
            v_item.stock_id,
            'RETURN',
            v_item.quantity,
            v_item.qty_in_base_units,
            v_item.product_presentation_id,
            NULL,
            v_item.location_id,
            v_item.organization_id
        );

        -- Insertar nuevo order_item con el lote intercambiado
        -- Hereda todos los valores del ítem original (precio, cantidad, etc.)
        INSERT INTO order_items (
            order_id,
            product_id,
            product_presentation_id,
            lot_id,
            stock_id,
            location_id,
            quantity,
            qty_in_base_units,
            over_sell_quantity,
            price,
            logic_type,
            subtotal,
            discount,
            tax,
            total,
            status,
            organization_id,
            item_type,
            observation,
            sell_unit
        ) VALUES (
            v_item.order_id,
            v_item.product_id,
            v_item.product_presentation_id,
            p_lot_id_new,
            v_new_stock_id,
            v_item.location_id,
            v_item.quantity,
            v_item.qty_in_base_units,
            0,
            v_item.price,
            v_item.logic_type,
            v_item.subtotal,
            v_item.discount,
            v_item.tax,
            v_item.total,
            'COMPLETED',
            v_item.organization_id,
            v_item.item_type,
            p_observation,
            v_item.sell_unit
        );

    ELSE
        RAISE EXCEPTION 'Tipo de devolución desconocido: %', p_return_type;
    END IF;

END;
$$;

-- Otorgar acceso al rol anon/authenticated según el setup de Supabase
-- GRANT EXECUTE ON FUNCTION return_order_item TO authenticated;
