import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { getUserId } from '@/service';
import { createWasteStockMovement } from '@/service/stockMovement';
import type { Lot } from '@/types/lots';
import type { ProductPresentation } from '@/types/productPresentation';
import { useInvalidateStockQueries } from '@/hooks/useInvalidateStockQueries';
import { ArrowDownFromLine } from 'lucide-react';
import { useState } from 'react';
import { toast } from "sonner";
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { formatDate } from '@/utils';
import { UseLocationsContext } from '@/contexts/LocationsContext';

type RegisterWasteProps = {
    lots: (Lot & { product_presentation_id?: number | null })[];
    productPresentation: Pick<ProductPresentation, 'product_presentation_id' | 'product_presentation_name' | 'bulk_quantity_equivalence' | 'sell_unit'>;
    productName: string;
};

const RegisterWaste = ({ lots, productPresentation, productName }: RegisterWasteProps) => {
    const invalidateStock = useInvalidateStockQueries();
    const queryClient = useQueryClient();
    const { locations } = UseLocationsContext();

    const [open, setOpen] = useState(false);
    const [quantities, setQuantities] = useState<Record<string, number | null>>({});
    const [isSubmitting, setIsSubmitting] = useState(false);

    const { data: userId } = useQuery({
        queryKey: ["user-id"],
        queryFn: getUserId,
    });

    const bqe = productPresentation.bulk_quantity_equivalence ?? 1;
    const presentationName = productPresentation.product_presentation_name;

    // Flatten all stocks across all lots into table rows
    const rows = lots.flatMap((lot) =>
        (lot.stock ?? []).map((stock) => ({
            lot_id: lot.lot_id,
            lot_date: lot.created_at,
            stock_id: stock.stock_id,
            location_id: stock.location_id,
            available: stock.quantity ?? 0,
        }))
    );

    const hasAnyQuantity = rows.some((r) => (quantities[r.stock_id] ?? 0) > 0);

    const handleSubmit = async () => {
        const rowsToProcess = rows.filter((r) => (quantities[r.stock_id] ?? 0) > 0);
        if (rowsToProcess.length === 0) return;

        setIsSubmitting(true);
        try {
            await Promise.all(
                rowsToProcess.map((r) => {
                    const qty = quantities[r.stock_id]!;
                    return createWasteStockMovement({
                        lot_id: r.lot_id,
                        stock_id: r.stock_id,
                        movement_type: "WASTE",
                        quantity: qty,
                        qty_in_base_units: qty * bqe,
                        product_presentation_id: productPresentation.product_presentation_id,
                        from_location_id: r.location_id,
                        to_location_id: null,
                        should_notify_owner: false,
                        created_by: userId ?? null,
                    });
                })
            );
            invalidateStock();
            queryClient.invalidateQueries({ queryKey: ['product-lots'] });
            toast.success("Merma registrada con éxito");
            setOpen(false);
            setQuantities({});
        } catch (error) {
            const msg =
                typeof error === "object" && error !== null && "message" in error
                    ? String((error as { message?: unknown }).message)
                    : "Error desconocido";
            toast.error("Error al registrar merma: " + msg);
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) setQuantities({}); }}>
            <DialogTrigger asChild>
                <Button variant="destructive" size="icon">
                    <ArrowDownFromLine size={12} />
                </Button>
            </DialogTrigger>
            <DialogContent className='max-w-[600px]'>
                <h3 className='text-lg font-medium mb-1'>Registrar merma</h3>
                <p className='text-sm text-muted-foreground mb-3'>
                    {productName} — {presentationName}
                </p>

                {rows.length === 0 ? (
                    <p className='text-sm text-muted-foreground'>No hay lotes con stock disponible.</p>
                ) : (
                    <table className='w-full border-collapse text-sm'>
                        <thead>
                            <tr className='bg-muted text-muted-foreground'>
                                <th className='border border-border px-2 py-1 text-left font-normal'>Lote</th>
                                <th className='border border-border px-2 py-1 text-left font-normal'>Ubicación</th>
                                <th className='border border-border px-2 py-1 text-center font-normal'>Disponible</th>
                                <th className='border border-border px-2 py-1 text-center font-normal'>Seleccionar</th>
                                <th className='border border-border px-2 py-1 text-center font-normal'>Cantidad ({presentationName})</th>
                            </tr>
                        </thead>
                        <tbody>
                            {rows.map((row) => {
                                const qty = quantities[row.stock_id] ?? null;
                                const locationName = locations.find(l => l.location_id === row.location_id)?.name ?? 'Sin ubicación';
                                return (
                                    <tr key={row.stock_id}>
                                        <td className='border border-border px-2 py-1'>{formatDate(row.lot_date)}</td>
                                        <td className='border border-border px-2 py-1 text-muted-foreground'>{locationName}</td>
                                        <td className='border border-border px-2 py-1 text-center'>
                                            {row.available}
                                        </td>
                                        <td className='border border-border px-2 py-1 text-center'>
                                            <Button
                                                variant='ghost'
                                                size='sm'
                                                className='h-6 px-2 text-xs'
                                                onClick={() =>
                                                    setQuantities((prev) => ({
                                                        ...prev,
                                                        [row.stock_id]: row.available,
                                                    }))
                                                }
                                            >
                                                Seleccionar
                                            </Button>
                                        </td>
                                        <td className='border border-border px-2 py-1'>
                                            <Input
                                                value={qty ?? ""}
                                                onChange={(e) => {
                                                    const val = e.target.value;
                                                    setQuantities((prev) => ({
                                                        ...prev,
                                                        [row.stock_id]: val ? Number(val) : null,
                                                    }));
                                                }}
                                                placeholder='0'
                                                type='number'
                                                min={0}
                                                className='h-7 text-center w-24 mx-auto'
                                            />
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                )}

                <Button
                    className='mt-4'
                    disabled={!hasAnyQuantity || isSubmitting}
                    onClick={handleSubmit}
                    variant='destructive'
                >
                    Registrar merma
                </Button>
            </DialogContent>
        </Dialog>
    );
};

export default RegisterWaste;
