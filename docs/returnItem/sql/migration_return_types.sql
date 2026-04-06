-- =============================================================================
-- MIGRACIÓN: Tipos necesarios para el flujo de devolución de ítems
-- Archivo: docs/sql/migration_return_types.sql
--
-- NOTA: Los bloques DO asumen que los tipos son PostgreSQL ENUMs.
-- Si en tu proyecto son columnas TEXT sin enum, esta migración no aplica
-- y podés ignorarla (los valores ya funcionan como texto libre).
--
-- Verificá los nombres exactos de tus enums antes de ejecutar:
--   SELECT typname FROM pg_type WHERE typcategory = 'E';
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. order_items.status — agregar PENDING_RETURN y RETURNED
--    Enum esperado: movement_status (ajustá si el nombre difiere)
-- -----------------------------------------------------------------------------

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_enum
        WHERE enumlabel = 'PENDING_RETURN'
          AND enumtypid = 'movement_status'::regtype
    ) THEN
        ALTER TYPE movement_status ADD VALUE 'PENDING_RETURN';
    END IF;
END$$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_enum
        WHERE enumlabel = 'RETURNED'
          AND enumtypid = 'movement_status'::regtype
    ) THEN
        ALTER TYPE movement_status ADD VALUE 'RETURNED';
    END IF;
END$$;

-- -----------------------------------------------------------------------------
-- 2. stock_movements.movement_type — agregar RETURN
--    Enum esperado: stock_movement_type (ajustá si el nombre difiere)
-- -----------------------------------------------------------------------------

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_enum
        WHERE enumlabel = 'RETURN'
          AND enumtypid = 'stock_movement_type'::regtype
    ) THEN
        ALTER TYPE stock_movement_type ADD VALUE 'RETURN';
    END IF;
END$$;

-- -----------------------------------------------------------------------------
-- 3. payments.payment_type — agregar ORDER_RETURN
--    Enum esperado: payment_type (ajustá si el nombre difiere)
-- -----------------------------------------------------------------------------

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_enum
        WHERE enumlabel = 'ORDER_RETURN'
          AND enumtypid = 'payment_type'::regtype
    ) THEN
        ALTER TYPE payment_type ADD VALUE 'ORDER_RETURN';
    END IF;
END$$;
