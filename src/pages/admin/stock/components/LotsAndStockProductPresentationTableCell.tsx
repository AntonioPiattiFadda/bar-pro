import { InfoTooltip } from '@/components/ui/InfoTooltip';
import type { Lot } from '@/types/lots';
import type { ProductPresentation } from '@/types/productPresentation';
import type { Stock } from '@/types/stocks';
import StockCardContainer from './StockCardContainer';
import { formatDate } from '@/utils';
import LotHistory from './lotHistoty/LotHistory';
import { EditLotData } from './lotBtns/EditLotData';
import DeleteLotBtn from './lotBtns/DeleteLotBtn';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { usePresentationAccordion } from '@/hooks/usePresentationAccordion';

const StockCardComponent = ({ stock, productPresentationId }: {
    stock?: Stock[];
    productPresentationId: number;
}) => {
    return (stock?.map((stock) => {
        return (
            <StockCardContainer key={stock.stock_id} stock={stock} productPresentationId={productPresentationId} />
        )
    }))
};

const LotsAndStockProductPresentationTableCell = ({
    lots,
    productPresentationId,
    productName,
    productPresentation,
}: {
    lots: (Lot & { product_presentation_id: number })[];
    productPresentationId: number | null;
    productName?: string;
    productPresentation?: Pick<ProductPresentation, 'product_presentation_id' | 'product_presentation_name' | 'bulk_quantity_equivalence' | 'sell_unit' | 'auto_stock_calc'>;
}) => {

    const { isOpen, toggle } = usePresentationAccordion(productPresentationId);

    if (!productPresentationId) return null;

    const reducedStock = lots.reduce((acc, lot) => {
        const lotStock = lot.stock?.reduce((sAcc: number, stockItem: Stock) => {
            return sAcc + (stockItem.quantity || 0);
        }, 0) || 0;
        return acc + lotStock;
    }, 0) || 0;

    const reducedReservedForTransferring = lots.reduce((acc, lot) => {
        const lotStock = lot.stock?.reduce((sAcc: number, stockItem: Stock) => {
            return sAcc + (stockItem.reserved_for_transferring_quantity || 0);
        }, 0) || 0;
        return acc + lotStock;
    }, 0) || 0;

    const reducedReservedForSelling = lots.reduce((acc, lot) => {
        const lotStock = lot.stock?.reduce((sAcc: number, stockItem: Stock) => {
            return sAcc + (stockItem.reserved_for_selling_quantity || 0);
        }, 0) || 0;
        return acc + lotStock;
    }, 0) || 0;

    return (
        <div className="flex gap-6 items-start">
            {/* Panel izquierdo: totales unificados */}
            <div className="shrink-0">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
                    Todos los lotes
                </p>
                <table className="border-collapse border border-border text-xs">
                    <thead>
                        <tr className="bg-muted">
                            <th className="border border-border px-2 py-0.5 text-center font-normal text-muted-foreground">Cantidad</th>
                            <th className="border border-border px-2 py-0.5 text-center font-normal text-muted-foreground">Reserv. transf.</th>
                            <th className="border border-border px-2 py-0.5 text-center font-normal text-muted-foreground">Reserv. venta</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr>
                            <td className="border border-border px-2 py-0.5 text-center font-semibold">{reducedStock}</td>
                            <td className="border border-border px-2 py-0.5 text-center">{reducedReservedForTransferring}</td>
                            <td className="border border-border px-2 py-0.5 text-center">{reducedReservedForSelling}</td>
                        </tr>
                    </tbody>
                </table>
            </div>

            {/* Divisor */}
            <div className="self-stretch w-px bg-border" />

            {/* Panel derecho: detalle por lote (colapsable) */}
            <div className="flex-1 min-w-0">
                <Collapsible open={isOpen} onOpenChange={toggle}>
                    <CollapsibleTrigger className="flex items-center gap-1 mb-2 group cursor-pointer">
                        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                            Detalle por lote
                        </p>
                        {isOpen
                            ? <ChevronDown className="w-3 h-3 text-muted-foreground" />
                            : <ChevronRight className="w-3 h-3 text-muted-foreground" />
                        }
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                        <div className="flex flex-col gap-3">
                            {lots.map((lot) => (
                                <div key={lot.lot_id} className="border border-border rounded-md p-2">
                                    <div className="flex gap-2 items-center mb-2 flex-wrap">
                                        <span className="text-xs font-semibold">Lote: {formatDate(lot.created_at)}</span>
                                        <div className="flex items-center gap-1">
                                            <span className="text-xs text-muted-foreground">Historial</span>
                                            <InfoTooltip message="Ver mermas, ventas, rendimiento y transformaciones de este lote" />
                                            <LotHistory lotId={lot.lot_id || null} />
                                        </div>
                                        {productPresentation && productName && (
                                            <div className="flex items-center gap-1">
                                                <span className="text-xs text-muted-foreground">Costos</span>
                                                <InfoTooltip message="Editar los costos de compra de este lote" />
                                                <EditLotData
                                                    productName={productName ?? ''}
                                                    productId={lots[0]?.product_id ?? 0}
                                                    productPresentation={productPresentation}
                                                    lotId={lot.lot_id}
                                                />
                                            </div>
                                        )}
                                        <DeleteLotBtn lotId={lot.lot_id} />
                                    </div>
                                    <StockCardComponent stock={lot.stock} productPresentationId={productPresentationId} />
                                </div>
                            ))}
                        </div>
                    </CollapsibleContent>
                </Collapsible>
            </div>
        </div>
    );
}

export default LotsAndStockProductPresentationTableCell
