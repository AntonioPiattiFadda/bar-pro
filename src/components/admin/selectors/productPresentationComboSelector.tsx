import { Input } from "@/components/ui/input";
import {
  getPresentationByShortCode,
  getProductPresentation,
  getProductPresentations,
  searchPresentationsByName,
} from "@/service/productPresentations";
import { getProduct } from "@/service/products";
import type { ProductPresentation } from "@/types/productPresentation";
import type { Product } from "@/types/products";
import { debounce } from "lodash";
import { ChevronDown, Loader2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

export type PresentationSelectPayload = {
  product: Product;
  presentations: ProductPresentation[];
  presentation: Partial<ProductPresentation>;
};

function bulkLabel(bulkQty: number | null, sellUnit: string | null): string | null {
  if (!bulkQty || bulkQty === 1) return null;
  const unit = sellUnit === "BY_WEIGHT" ? "kg" : "un";
  return `${bulkQty} ${unit}`;
}

export function ProductPresentationComboSelector({
  onSelect,
  focusRef,
  selectedLabel,
  selectedProductName,
  isFetchWithLots = false,
  locationId = null,
}: {
  onSelect: (payload: PresentationSelectPayload) => void;
  focusRef?: React.RefObject<HTMLInputElement>;
  selectedLabel?: string;
  selectedProductName?: string;
  onCreateNew?: () => void;
  isFetchWithLots?: boolean;
  locationId?: number | null;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [shortCode, setShortCode] = useState("");
  const [shortCodeError, setShortCodeError] = useState<string | null>(null);
  const [inputValue, setInputValue] = useState("");
  const [options, setOptions] = useState<Awaited<ReturnType<typeof searchPresentationsByName>>>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isSelecting, setIsSelecting] = useState(false);

  const comboboxRef = useRef<HTMLDivElement>(null);
  const dropdownInputRef = useRef<HTMLInputElement>(null);
  const shortCodeInputRef = useRef<HTMLInputElement>(null);
  // Stable ref so handleSelect never recreates when onSelect prop changes
  const onSelectRef = useRef(onSelect);
  useEffect(() => { onSelectRef.current = onSelect; }, [onSelect]);

  const isPending = isSearching || isSelecting;

  // Restore focus to short code input once a selection fetch resolves (only when dropdown is closed)
  useEffect(() => {
    if (!isPending && !isOpen) shortCodeInputRef.current?.focus();
  }, [isPending, isOpen]);

  // Close on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (comboboxRef.current && !comboboxRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // Focus search input when dropdown opens; clear on close
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => dropdownInputRef.current?.focus(), 0);
    } else {
      setInputValue("");
      setOptions([]);
    }
  }, [isOpen]);

  // Stable — no deps, uses onSelectRef internally
  // immediateShortCode: set synchronously before the async fetch (instant UI feedback)
  const handleSelect = useCallback(async (presentationId: number, immediateShortCode?: number | null) => {
    setIsOpen(false);
    setShortCodeError(null);
    if (immediateShortCode !== undefined) {
      setShortCode(immediateShortCode != null ? String(immediateShortCode) : "");
    }
    setIsSelecting(true);
    try {
      const { presentation } = await getProductPresentation(presentationId);
      const productId = presentation.product_id as number;
      const [presArr, { product }] = await Promise.all([
        getProductPresentations(productId, isFetchWithLots, isFetchWithLots && locationId != null, locationId ?? null),
        getProduct(productId),
      ]);
      const matchedPresentation =
        presArr?.find((p) => p.product_presentation_id === presentationId) ?? presentation;
      // Confirm shortCode from fetched data (covers shortCode-search path too)
      setShortCode(matchedPresentation.short_code != null ? String(matchedPresentation.short_code) : "");
      onSelectRef.current({
        product,
        presentations: (presArr ?? []) as unknown as ProductPresentation[],
        presentation: matchedPresentation as Partial<ProductPresentation>,
      });
    } catch {
      toast("Error al cargar el producto", { icon: "⚠️" });
    } finally {
      setIsSelecting(false);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Name search (debounced, stable)
  const fetchByName = useCallback(async (query: string) => {
    if (!query.trim()) { setOptions([]); return; }
    setIsSearching(true);
    try {
      setOptions(await searchPresentationsByName(query));
    } catch {
      setOptions([]);
    } finally {
      setIsSearching(false);
    }
  }, []);

  const debouncedFetchByName = useMemo(() => debounce(fetchByName, 300), [fetchByName]);

  useEffect(() => {
    debouncedFetchByName(inputValue);
    return () => debouncedFetchByName.cancel();
  }, [inputValue, debouncedFetchByName]);

  // Short code search (debounced, stable — handleSelect is stable)
  const runShortCodeSearch = useCallback(async (code: string) => {
    if (!code) { setShortCodeError(null); return; }
    const num = parseInt(code);
    if (isNaN(num)) return;
    setIsSearching(true);
    setShortCodeError(null);
    try {
      const result = await getPresentationByShortCode(num);
      if (result) {
        await handleSelect(result.product_presentation_id);
      } else {
        setShortCodeError(`Sin resultados para código ${num}`);
      }
    } catch {
      setShortCodeError("Error al buscar");
    } finally {
      setIsSearching(false);
    }
  }, [handleSelect]);

  const debouncedShortCode = useMemo(
    () => debounce(runShortCodeSearch, 300),
    [runShortCodeSearch]
  );

  useEffect(() => {
    debouncedShortCode(shortCode);
    return () => debouncedShortCode.cancel();
  }, [shortCode, debouncedShortCode]);

  const triggerLabel =
    selectedProductName && selectedLabel
      ? `${selectedProductName} — ${selectedLabel}`
      : selectedLabel || selectedProductName || "Seleccionar envase";

  return (
    <div className="flex flex-col gap-1">
      <div
        className="relative w-full inline-flex border border-gray-200 rounded-md h-9"
        ref={comboboxRef}
      >
        {/* Short code input */}
        <div className="flex items-center border-r border-gray-200 shrink-0">
          <span className="px-2 text-xs text-muted-foreground font-medium whitespace-nowrap select-none">
            Cód.
          </span>
          <Input
            ref={(el) => {
              shortCodeInputRef.current = el;
              if (focusRef) (focusRef as React.MutableRefObject<HTMLInputElement | null>).current = el;
            }}
            className="border-none h-9 w-14 truncate px-1"
            value={shortCode}
            placeholder="---"
            disabled={isPending}
            type="number"
            onChange={(e) => {
              setShortCode(e.target.value);
              setShortCodeError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                debouncedShortCode.cancel();
                runShortCodeSearch(shortCode);
              }
            }}
          />
        </div>

        {/* Trigger button */}
        <button
          type="button"
          onClick={() => setIsOpen((o) => !o)}
          disabled={isPending}
          className="flex items-center justify-between w-full px-3 text-sm text-left border-none text-newDsForeground rounded-r-md hover:bg-accent hover:text-accent-foreground focus:outline-none focus:ring-2 focus:ring-ring transition-colors duration-200"
        >
          <span className="block truncate min-w-0">
            {isPending ? "Cargando..." : triggerLabel}
          </span>
          {isPending ? (
            <Loader2 className="w-4 h-4 animate-spin text-muted-foreground shrink-0 ml-2" />
          ) : (
            <ChevronDown className="w-5 h-5 text-muted-foreground shrink-0 ml-2" />
          )}
        </button>

        {/* Dropdown */}
        {isOpen && (
          <div className="absolute z-30 w-full top-full mt-1 bg-card border border-border rounded-md shadow-lg">
            <div className="p-2">
              <input
                ref={dropdownInputRef}
                type="text"
                className="w-full px-3 py-2 text-sm bg-muted text-muted-foreground border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-ring"
                placeholder="Buscar por nombre..."
                value={inputValue}
                disabled={isSelecting}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    if (options.length > 0) handleSelect(options[0].product_presentation_id, options[0].short_code);
                  }
                }}
              />
            </div>
            <ul className="max-h-60 overflow-auto py-1" role="listbox">
              {isSearching ? (
                <li className="px-3 py-2 text-muted-foreground flex items-center gap-2 text-sm">
                  <Loader2 className="w-4 h-4 animate-spin" /> Buscando...
                </li>
              ) : options.length === 0 ? (
                <li className="px-3 py-2 text-muted-foreground text-sm">
                  {inputValue ? "Sin resultados" : "Escribí para buscar"}
                </li>
              ) : (
                options.map((opt) => {
                  const bulk = bulkLabel(opt.bulk_quantity_equivalence, opt.sell_unit);
                  return (
                    <li
                      key={opt.product_presentation_id}
                      className="px-3 py-2 cursor-pointer hover:bg-muted text-sm"
                      role="option"
                      onClick={() => handleSelect(opt.product_presentation_id, opt.short_code)}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium truncate">
                          {opt.short_code ? `${opt.short_code} - ` : ""}
                          {opt.product_presentation_name}
                        </span>
                        {bulk && (
                          <span className="text-xs text-muted-foreground shrink-0">{bulk}</span>
                        )}
                      </div>
                      <span className="block text-xs text-muted-foreground">
                        {opt.product_name}
                      </span>
                    </li>
                  );
                })
              )}
              {/* {onCreateNew && (
                <li className="border-t border-border">
                  <button
                    type="button"
                    className="w-full flex items-center gap-2 px-3 py-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                    onClick={() => { setIsOpen(false); onCreateNew(); }}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Crear nuevo producto/envase
                  </button>
                </li>
              )} */}
            </ul>
          </div>
        )}
      </div>

      {/* Short code error */}
      {shortCodeError && (
        <p className="text-xs text-destructive">{shortCodeError}</p>
      )}
    </div>
  );
}
