import { UseLocationsContext } from '@/contexts/LocationsContext';
import type { Stock } from '@/types/stocks';
import AssignStock from './AssignStock';
import { InfoTooltip } from '@/components/ui/InfoTooltip';

const StockCardContainer = ({ stock, productPresentationId }: {
    stock: Stock;
    productPresentationId: number;
}) => {

    const locations = UseLocationsContext().locations;

    const locationName = locations.find(location => location.location_id === stock.location_id)?.name || 'Sin ubicación';

    const isUnassignedStock = !stock.location_id;
    return (
        <div key={stock.stock_id} className="mb-1 flex gap-4 items-end">
            <div className="text-xs">
                <div className="font-medium text-muted-foreground mb-1">{locationName}</div>
                <table className="border-collapse border border-border">
                    <thead>
                        <tr className="bg-muted">
                            <th className="border border-border px-2 py-0.5 text-center font-normal text-muted-foreground">Cantidad</th>
                            <th className="border border-border px-2 py-0.5 text-center font-normal text-muted-foreground">Reserv. transferencia</th>
                            <th className="border border-border px-2 py-0.5 text-center font-normal text-muted-foreground">Reserv. venta</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr>
                            <td className="border border-border px-2 py-0.5 text-center font-semibold">{stock.quantity || 0}</td>
                            <td className="border border-border px-2 py-0.5 text-center">{stock.reserved_for_transferring_quantity || 0}</td>
                            <td className="border border-border px-2 py-0.5 text-center">{stock.reserved_for_selling_quantity || 0}</td>
                        </tr>
                    </tbody>
                </table>
            </div>
            {isUnassignedStock && (
                <div className="flex flex-col items-center gap-1">
                    <div className="flex items-center gap-1">
                        <span className="text-xs text-muted-foreground">Asignar</span>
                        <InfoTooltip message="Asignar este stock a una ubicación" />
                    </div>
                    <AssignStock stock={stock} productPresentationId={productPresentationId} />
                </div>
            )}
        </div>
    )
}

export default StockCardContainer