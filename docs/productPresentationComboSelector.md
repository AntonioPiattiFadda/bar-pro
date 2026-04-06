# ProductPresentationComboSelector

**File:** `src/components/shared/selectors/productPresentationComboSelector.tsx`

## Purpose

A combo-box selector that lets users find a product presentation either by **numeric short code** or by **name search**. On selection it assembles a payload with the full product, all its presentations, and the chosen presentation, then calls `onSelect`.

---

## Props

| Prop | Type | Required | Description |
|---|---|---|---|
| `onSelect` | `(payload: PresentationSelectPayload) => void` | Yes | Called when a presentation is confirmed |
| `focusRef` | `React.RefObject<HTMLInputElement>` | No | Forwarded to the short-code input for programmatic focus |
| `selectedLabel` | `string` | No | Display label of the currently selected presentation |
| `selectedProductName` | `string` | No | Display name of the currently selected product (shown below the label) |

### `PresentationSelectPayload`

```ts
type PresentationSelectPayload = {
  product: Product;
  presentations: ProductPresentation[];
  presentation: Partial<ProductPresentation>;
};
```

---

## UI Structure

```
[ short-code input ] [ dropdown trigger button ▼ ]
                     ┌────────────────────────────┐
                     │ [ text search input ]      │
                     │ ─────────────────────────  │
                     │  123 - Presentation Name   │
                     │        product name        │
                     │  ...                       │
                     └────────────────────────────┘
```

- Short-code input is a narrow number field on the left side of the row.
- The trigger button fills the rest and shows the current selection (or a placeholder).
- The dropdown is absolutely positioned below the trigger.

---

## Search Modes

### 1. Short Code

- Fires on input change (300 ms debounce) or immediately on `Enter`.
- Searches `product_presentations` where `pp.short_code = ?`, limit 1.
- If found → calls `handleSelect` directly, no dropdown shown.
- If not found → shows a red error message below the input.

### 2. Name Search

- Fires when text is typed inside the open dropdown (300 ms debounce).
- Searches `product_presentation_name` and `product_name` with `LIKE`, limit 40, ordered by presentation name.
- Results populate the dropdown list.
- `Enter` selects the first result.

---

## Selection Flow (`handleSelect`)

1. Closes the dropdown, clears input and options.
2. Resolves the current `locationId`.
3. Fetches the product and all its presentations.
4. Finds the matching presentation by `product_presentation_id` (falls back to the first one).
5. Calls `onSelect({ product, presentations, presentation })`.
6. On any error → shows a toast warning.

---

## State

| State | Purpose |
|---|---|
| `isOpen` | Controls dropdown visibility |
| `shortCode` | Value of the numeric short-code input |
| `shortCodeError` | Error shown below the short-code input when no match is found |
| `inputValue` | Text in the dropdown name-search input |
| `options` | Results shown in the dropdown list |
| `isSearching` | True while a search query is in-flight |
| `isSelecting` | True while `handleSelect` is loading product data |

`isPending = isSearching || isSelecting` — disables inputs and shows a spinner.

---

## Key Behaviors

- **Click outside** closes the dropdown.
- **Short code bypasses the dropdown** — it resolves and selects immediately.
- **Debounce is cancelled on unmount** to prevent state updates on unmounted components.
- `focusRef` lets the parent focus the short-code field (e.g., after adding an item to cart).
