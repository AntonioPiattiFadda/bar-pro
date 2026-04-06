import { useQueryClient } from "@tanstack/react-query";

/**
 * Devuelve una función que invalida todas las queries relacionadas con
 * productos y stock (stock activo, vendidos, todos).
 * Usarla cada vez que se crea, edita o elimina un producto, presentación o lote.
 */
export const useInvalidateStockQueries = () => {
    const queryClient = useQueryClient();

    return () => {
        queryClient.invalidateQueries({ queryKey: ["products"] });
        queryClient.invalidateQueries({ queryKey: ["sold-stock-products"] });
        queryClient.invalidateQueries({ queryKey: ["all-products"] });
    };
};
