import {
    getLotSalesRpc,
    getLotTransformationsRpc,
    getLotWastesRpc,
    type LotSaleRow,
    type LotTransformationRow,
    type LotWasteRow,
} from "@/service/lotHistory";
import { getLocationColors } from "@/service/locationColors";
import { getLotById } from "@/service/lots";
import { getLotStocks } from "@/service/stock";
import { useQuery } from "@tanstack/react-query";
import LotHistoryHeader from "./LotHistoryHeader";
import { LotDailyChart } from "./LotDailyChart";
import { LotTransformationsView } from "./LotTransformationsView";

// ── Central fetching component ────────────────────────────────────────────────

const LotHistoryData = ({ lotId }: { lotId: number }) => {

    // ── All queries fire in parallel ──────────────────────────────────────
    const { data: lot, isLoading: loadingLot } = useQuery({
        queryKey: ["lot", lotId],
        queryFn: () => getLotById(lotId),
    });

    const { data: stocks = [], isLoading: loadingStocks } = useQuery({
        queryKey: ["lot-stocks", lotId],
        queryFn: async () => {
            const { lotStock } = await getLotStocks(lotId);
            return lotStock;
        },
    });

    const { data: locationColors = [] } = useQuery({
        queryKey: ["location-colors"],
        queryFn: getLocationColors,
        staleTime: Infinity,
    });

    const { data: sales = [], isLoading: loadingSales } = useQuery<LotSaleRow[]>({
        queryKey: ["lot-sales-rpc", lotId],
        queryFn: () => getLotSalesRpc(lotId),
    });

    const { data: wastes = [], isLoading: loadingWastes } = useQuery<LotWasteRow[]>({
        queryKey: ["lot-wastes-rpc", lotId],
        queryFn: () => getLotWastesRpc(lotId),
    });

    const { data: transformations = [], isLoading: loadingTransformations } = useQuery<Partial<LotTransformationRow>[]>({
        queryKey: ["lot-transformations-rpc", lotId],
        queryFn: () => getLotTransformationsRpc(lotId),
    });


    return (
        <>
            {/* Header: lot info + stock per location */}
            <LotHistoryHeader
                lot={lot}
                loadingLot={loadingLot}
                stocks={stocks}
                loadingStocks={loadingStocks}
                locationColors={locationColors}
                sales={sales}
                loadingSales={loadingSales}
                wastes={wastes}
                loadingWastes={loadingWastes}
            />

            {/* Daily activity chart */}
            <LotDailyChart
                sales={sales}
                loadingSales={loadingSales}
                wastes={wastes}
                loadingWastes={loadingWastes}
                transformations={transformations}
                loadingTransformations={loadingTransformations}
            />

            {/* Transformations detail */}
            <LotTransformationsView
                lotId={lotId}
                transformations={transformations}
                loadingTransformations={loadingTransformations}
            />

            {/* TODO: stats */}
            {/* TODO: timeline */}
            {/* TODO: footer */}
        </>
    );
};

export default LotHistoryData;
