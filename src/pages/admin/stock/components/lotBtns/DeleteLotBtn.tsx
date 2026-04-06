import { Button } from "@/components/ui/button";
import { deleteLot } from "@/service/lots";
import { useInvalidateStockQueries } from "@/hooks/useInvalidateStockQueries";
import { useMutation } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

interface DeleteLotBtnProps {
    lotId: number | null;
}

const DeleteLotBtn = ({ lotId }: DeleteLotBtnProps) => {
    const invalidateStock = useInvalidateStockQueries();
    const [confirmDelete, setConfirmDelete] = useState(false);

    const deleteLotMutation = useMutation({
        mutationFn: async (id: number) => {
            return await deleteLot(id);
        },
        onSuccess: () => {
            invalidateStock();
            setConfirmDelete(false);
            toast.success("Lote eliminado");
        },
        onError: (error: Error) => {
            setConfirmDelete(false);
            toast.error(error.message || "Error al eliminar el lote");
        },
    });

    const handleClick = async () => {
        if (!lotId) return;

        if (!confirmDelete) {
            setConfirmDelete(true);
            return;
        }

        await deleteLotMutation.mutateAsync(lotId);
    };

    return (
        <Button
            variant={confirmDelete ? "destructive" : "ghost"}
            size="sm"
            disabled={!lotId || deleteLotMutation.isLoading}
            onClick={handleClick}
            onBlur={() => setConfirmDelete(false)}
            className={confirmDelete ? "" : "text-destructive hover:text-destructive"}
        >
            <Trash2 className="w-4 h-4 mr-1" />
            {deleteLotMutation.isLoading
                ? "Eliminando..."
                : confirmDelete
                    ? "Confirmar"
                    : "Eliminar"}
        </Button>
    );
};

export default DeleteLotBtn;
