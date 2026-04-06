import type { Lot } from "@/types/lots";

/**
 * Numeric fields that participate in dependent calculations.
 */
type NumericField =
    | "initial_stock_quantity"
    | "purchase_cost_per_unit";

/**
 * Update a Lot with a partial patch and keep dependent fields consistent.
 * Rules:
 * - Changing initial_stock_quantity:
 *   - If stock <= 0 => zero-out per-unit fields.
 * - Changing purchase_cost_per_unit: just set it.
 */
export function updateLotWithCalculations(lot: Lot, patch: Partial<Lot>): Lot {
    const merged: Lot = { ...lot, ...patch };

    const stock = numberOrZero(merged.initial_stock_quantity);

    const changedKeys = new Set(Object.keys(patch) as (keyof Lot)[]);
    const changed = (k: NumericField) => changedKeys.has(k as keyof Lot);

    let purchasePerUnit = numberOrZero(merged.purchase_cost_per_unit);

    if (changed("initial_stock_quantity") && stock <= 0) {
        purchasePerUnit = 0;
    }

    return {
        ...merged,
        initial_stock_quantity: stock,
        purchase_cost_per_unit: purchasePerUnit,
    };
}

/**
 * Convenience function to update a single numeric field with dependent-calculation rules.
 */
export function updateLotField(
    lot: Lot,
    field: NumericField,
    value: number | string
): Lot {
    const numeric = typeof value === "string" ? Number(value) : value;
    const patch: Partial<Lot> = { [field]: numeric } as Partial<Lot>;
    return updateLotWithCalculations(lot, patch);
}

function numberOrZero(v: unknown): number {
    const n = Number(v);
    return Number.isFinite(n) && !Number.isNaN(n) ? n : 0;
}
