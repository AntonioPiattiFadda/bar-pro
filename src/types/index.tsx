export type MovementStatus = 'PENDING' | 'COMPLETED' | 'CANCELLED' | 'IN_TRANSIT' | 'PENDING_RETURN' | 'RETURNED';


export type PaginationType = {
    page: number;
    pageSize: number;
};

export type SellType = 'MINOR' | 'MAYOR';

export type SellUnit = 'BY_UNIT' | 'BY_WEIGHT';

export type StockTypeToShow = 'STOCK' | 'SOLD' | 'NO-STOCK' | 'ALL';
