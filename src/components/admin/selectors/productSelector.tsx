/* eslint-disable @typescript-eslint/no-explicit-any */
import { adaptProductForDb } from "@/adapters/products";
import { useInvalidateStockQueries } from "@/hooks/useInvalidateStockQueries";
import { createProduct, getProductsByName } from "@/service/products";
import type { Product } from "@/types/products";
import { useMutation } from "@tanstack/react-query";
import { debounce } from "lodash";
import { Check, ChevronDown, Loader2, Plus } from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type SetStateAction,
} from "react";
import { toast } from "sonner";
import { emptyProduct } from "../emptyFormData";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

const PRODUCT_CHARACTER_LIMIT = 60;

// ---------- Context ----------
interface ProductSelectorContextType {
  value: Pick<Product, "product_id" | "product_name" | "updated_at">;
  onChange: (product: Product) => void;
  onCreated?: (product: Product) => void;
  disabled: boolean;
  withLots: boolean;
}

const ProductSelectorContext = createContext<ProductSelectorContextType | null>(null);

function useProductSelectorContext() {
  const ctx = useContext(ProductSelectorContext);
  if (!ctx) throw new Error("ProductSelector components must be used inside Root");
  return ctx;
}

// ---------- Root ----------
interface RootProps {
  value: Pick<Product, "product_id" | "product_name" | "updated_at">;
  onChange: (product: Product) => void;
  onCreated?: (product: Product) => void;
  disabled?: boolean;
  withLots?: boolean;
  children: ReactNode;
}

const ProductSelectorRoot = ({
  value,
  onChange,
  onCreated,
  disabled = false,
  withLots = false,
  children,
}: RootProps) => {
  return (
    <ProductSelectorContext.Provider value={{ value, onChange, onCreated, disabled, withLots }}>
      <div className="flex items-center gap-2 w-full">{children}</div>
    </ProductSelectorContext.Provider>
  );
};

// ---------- Select ----------
const SelectProduct = () => {
  const { value, onChange, onCreated, disabled, withLots } = useProductSelectorContext();
  const invalidateStock = useInvalidateStockQueries();

  const [isOpen, setIsOpen] = useState(false);
  const [inputValue, setInputValue] = useState(value.product_name || "");
  const [options, setOptions] = useState<Product[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const comboboxRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const createProductMutation = useMutation({
    mutationFn: async (name: string) => {
      const completedInformation = adaptProductForDb({ ...emptyProduct, product_name: name });
      return await createProduct(completedInformation);
    },
    onSuccess: (data) => {
      invalidateStock();
      onChange(data);
      onCreated?.(data);
      toast.success(`Producto "${data.product_name}" creado`);
      setIsOpen(false);
      setInputValue("");
    },
    onError: (err: any) => {
      console.error("[SelectProduct] error:", err);
      toast("Error al crear el producto");
    },
  });

  const fetchProducts = useCallback(
    async (searchValue: string) => {
      if (!searchValue) { setOptions([]); return; }
      setIsSearching(true);
      try {
        const data = await getProductsByName(searchValue, withLots);
        setOptions(data.products);
      } catch (err) {
        console.error("Error fetching products:", err);
        setOptions([]);
      } finally {
        setIsSearching(false);
      }
    },
    [withLots]
  );

  const debouncedFetchProducts = useMemo(
    () => debounce(fetchProducts, 300),
    [fetchProducts]
  );

  useEffect(() => {
    if (inputValue) debouncedFetchProducts(inputValue);
    else setOptions([]);
  }, [inputValue, debouncedFetchProducts]);

  useEffect(() => {
    const handleClickOutside = (event: { target: any }) => {
      if (comboboxRef.current && !comboboxRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleInputChange = (e: { target: { value: SetStateAction<string> } }) => {
    if ((e.target.value as string).length > PRODUCT_CHARACTER_LIMIT) {
      toast(`El nombre del producto no puede superar los ${PRODUCT_CHARACTER_LIMIT} caracteres.`);
      return;
    }
    setInputValue(e.target.value);
    setIsOpen(true);
  };

  const handleSelectProduct = (product: Product) => {
    onChange(product);
    setIsOpen(false);
    setInputValue("");
  };

  const isSearchValueNumeric = /^\d+$/.test(inputValue.trim());
  const isSearchExactMatch = options.some(
    (o) => o.product_name.toLowerCase() === inputValue.trim().toLowerCase()
  );

  return (
    <div className="relative w-full inline-flex border border-gray-200 rounded-md h-9" ref={comboboxRef}>
      <button
        onClick={() => {
          setIsOpen(!isOpen);
          if (!isOpen) setTimeout(() => inputRef.current?.focus(), 0);
        }}
        disabled={disabled}
        className={`flex items-center justify-between border-none w-full px-3 text-sm text-left text-newDsForeground rounded-md shadow-sm hover:bg-accent hover:text-accent-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:border-input transition-colors duration-200 ${disabled ? "cursor-not-allowed" : ""}`}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
      >
        <span className="block truncate text-black">
          {isSearching ? "Buscando..." : value.product_name || "Seleccionar producto"}
        </span>
        <ChevronDown className="w-5 h-5 text-muted-foreground" />
      </button>

      {isOpen && (
        <div className="absolute z-30 w-full mt-1 bg-card border-none rounded-md shadow-lg transition-all duration-200 ease-in-out opacity-100 scale-100 origin-top top-full">
          <div className="p-2">
            <input
              ref={inputRef}
              type="text"
              className="w-full px-3 py-2 text-sm bg-muted text-muted-foreground border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-ring focus:border-input"
              placeholder="Buscar por nombre..."
              value={inputValue}
              onChange={handleInputChange}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  if (options.length > 0) handleSelectProduct(options[0]);
                  else if (!isSearchValueNumeric && inputValue.trim()) createProductMutation.mutate(inputValue.trim());
                  else toast("No se encontró ningún producto con ese nombre.");
                }
              }}
            />
          </div>
          <ul className="max-h-60 overflow-auto py-1 text-base" role="listbox">
            {isSearching ? (
              <li className="relative px-3 py-2 text-muted-foreground cursor-default select-none flex items-center hover:bg-muted">
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Buscando...
              </li>
            ) : options.length === 0 ? (
              <li className="relative px-3 py-2 text-muted-foreground cursor-default select-none hover:bg-muted">
                No se encontraron resultados
              </li>
            ) : (
              options.map((option) => (
                <li
                  key={option.product_id}
                  className="relative px-3 py-2 cursor-pointer select-none transition-colors duration-200 hover:bg-muted text-popover-foreground"
                  role="option"
                  aria-selected={value.product_id === option.product_id}
                  onClick={() => handleSelectProduct(option)}
                >
                  <span className="block truncate">{option.product_name}</span>
                  {value.product_id === option.product_id && (
                    <span className="absolute inset-y-0 right-0 flex items-center pr-3 text-newDsForeground">
                      <Check className="w-5 h-5" />
                    </span>
                  )}
                </li>
              ))
            )}
            {!isSearchExactMatch && !isSearchValueNumeric && inputValue.trim() && (
              <li className="relative px-3 py-2 select-none border-t border-border mt-1">
                <button
                  onClick={() => createProductMutation.mutate(inputValue.trim())}
                  disabled={isSearching || createProductMutation.isLoading}
                  className="flex cursor-pointer gap-2 items-center text-muted-foreground hover:text-foreground text-sm"
                >
                  {createProductMutation.isLoading
                    ? <><Loader2 className="w-3 h-3 animate-spin" /> Creando...</>
                    : <>Agregar &quot;{inputValue}&quot; como nuevo producto</>}
                </button>
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
};

// ---------- Create ----------
const CreateProduct = () => {
  const { onChange, onCreated, disabled } = useProductSelectorContext();
  const invalidateStock = useInvalidateStockQueries();

  const [open, setOpen] = useState(false);
  const [productName, setProductName] = useState("");

  const createProductMutation = useMutation({
    mutationFn: async (name: string) => {
      const completedInformation = adaptProductForDb({ ...emptyProduct, product_name: name });
      console.log("[CreateProduct] creating product:", completedInformation);
      return await createProduct(completedInformation);
    },
    onSuccess: (data) => {
      invalidateStock();
      onChange(data);
      onCreated?.(data);
      toast.success(`Producto "${data.product_name}" creado`);
      setOpen(false);
      setProductName("");
    },
    onError: (err: any) => {
      console.error("[CreateProduct] error:", err);
      toast("Error al crear el producto");
    },
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          size="icon"
          className="border border-gray-200 shrink-0"
          disabled={disabled}
          variant="outline"
        >
          <Plus className="w-4 h-4" />
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Crear nuevo producto</DialogTitle>
          <DialogDescription>
            Ingresá el nombre del nuevo producto que quieras crear.
          </DialogDescription>
        </DialogHeader>

        <Input
          value={productName}
          disabled={createProductMutation.isLoading}
          onChange={(e) => setProductName(e.target.value)}
          placeholder="Nombre del producto"
          onKeyDown={(e) => {
            if (e.key === "Enter" && productName.trim()) {
              e.preventDefault();
              createProductMutation.mutate(productName.trim());
            }
          }}
        />

        <DialogFooter>
          <Button
            disabled={createProductMutation.isLoading}
            variant="outline"
            onClick={() => setOpen(false)}
          >
            Cancelar
          </Button>
          <Button
            disabled={createProductMutation.isLoading || !productName.trim()}
            onClick={() => createProductMutation.mutate(productName.trim())}
          >
            {createProductMutation.isLoading ? "Creando..." : "Crear"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

// ---------- Compound export ----------
export { ProductSelectorRoot, SelectProduct, CreateProduct };

// ---------- Default export (legacy) ----------
const ProductSelector = ({
  disabled,
  value,
  onChange,
  onCreated,
  withLots = false,
}: {
  value: Pick<Product, "product_id" | "product_name" | "updated_at">;
  disabled?: boolean;
  onChange: (value: Product) => void;
  onCreated?: (value: Product) => void;
  withLots?: boolean;
}) => (
  <ProductSelectorRoot value={value} onChange={onChange} onCreated={onCreated} disabled={disabled} withLots={withLots}>
    <SelectProduct />
    <CreateProduct />
  </ProductSelectorRoot>
);

export default ProductSelector;
