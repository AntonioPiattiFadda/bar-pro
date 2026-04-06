/* eslint-disable @typescript-eslint/no-explicit-any */
import * as React from 'react'
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'

import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { deleteProductPresentation } from '@/service/productPresentations'
import { deleteProduct } from '@/service/products'
import type { Lot } from '@/types/lots'
import type { ProductPresentation } from '@/types/productPresentation'
import type { Product } from '@/types/products'
import { formatDate, sliceLongNames } from '@/utils'
import {
    createColumnHelper,
    flexRender,
    getCoreRowModel,
    getPaginationRowModel,
    useReactTable,
    type ExpandedState,
} from '@tanstack/react-table'
import { ChevronDown, ChevronRight, Plus } from 'lucide-react'
import { InfoTooltip } from '@/components/ui/InfoTooltip'
import { PresentationShortCodeQuickEdit } from '@/components/admin/stock/PresentationShortCodeQuickEdit'
import { EditLotData } from './lotBtns/EditLotData'
import { ProductPresentationManagerTrigger } from '@/components/admin/productPresentationAndProductDialog/ProductPresentationManager'
import { Transformation } from '@/components/admin/transformation/Transformation'
import RegisterWaste from '@/components/admin/stock/RegisterWaste'
import { DeleteTableElementPopUp } from '../../../../components/admin/deleteTableElementPopUp'
import LotsAndStockProductPresentationTableCell from './LotsAndStockProductPresentationTableCell'
import { Label } from '@/components/ui/label'
import SalesHistory from './lotHistoty/LotHistory'
import { useMutation } from '@tanstack/react-query'
import { useInvalidateStockQueries } from '@/hooks/useInvalidateStockQueries'
import { AddLotBtn } from './lotBtns/addLotBtn'
import { createLot } from '@/service/lots'
import type { Stock } from '@/types/stocks'
import type { LotContainersStock } from '@/types/lotContainersStock'
import type { LotExtraCost } from '@/types/lotExtraCosts'
import { getUnassignedStock } from '@/utils/stock'
import { toast } from 'sonner'

const HeaderCell = ({ children }: { children: React.ReactNode }) => (
    <div className="">
        {children}
    </div>

)
const ProductActionsCell = ({ product }: { product: Product }) => {
    const invalidateStock = useInvalidateStockQueries();
    return (
        <div className='flex gap-2 justify-end'>
            <ProductPresentationManagerTrigger
                productId={product.product_id ?? null}
                onSuccess={() => invalidateStock()}
                isEditProp={true}
            />
            <DeleteTableElementPopUp
                elementId={product.product_id || ''}
                queryKey={['products']}
                deleteFn={async (id) => { await deleteProduct(Number(id)); }}
                elementName="el producto"
                size="icon"
                successMsgDescription="El producto ha sido eliminado correctamente."
                errorMsgDescription="No se pudo eliminar el producto."
                onSuccess={invalidateStock}
            />
        </div>
    );
};


const PresentationActionsCell = ({
    presentation,
    productName,
}: {
    presentation: Pick<ProductPresentation, 'product_presentation_id' | 'product_presentation_name' | 'bulk_quantity_equivalence' | 'sell_unit' | 'auto_stock_calc' | 'lots' | 'product_id'>;
    productName: string;
}) => {
    const invalidateStock = useInvalidateStockQueries();

    return (
        <div className='flex gap-3 items-end justify-end'>
            <div className='flex flex-col items-center gap-1'>
                <div className='flex items-center gap-1'>
                    <span className='text-xs text-muted-foreground'>Precios</span>
                    <InfoTooltip message="Gestionar precios de venta del envase" />
                </div>
                <EditLotData
                    productName={productName}
                    productId={presentation.product_id!}
                    productPresentation={presentation}
                />
            </div>
            <div className='flex flex-col items-center gap-1'>
                <div className='flex items-center gap-1'>
                    <span className='text-xs text-muted-foreground'>Transformar</span>
                    <InfoTooltip message="Transformar stock de este envase en otro" />
                </div>
                <Transformation initialPresentation={presentation} productName={productName} />
            </div>
            <div className='flex flex-col items-center gap-1'>
                <div className='flex items-center gap-1'>
                    <span className='text-xs text-muted-foreground'>Mermar</span>
                    <InfoTooltip message="Registrar una merma o pérdida de stock de este envase" />
                </div>
                <RegisterWaste
                    lots={presentation.lots ?? []}
                    productPresentation={presentation}
                    productName={productName}
                />
            </div>
            <DeleteTableElementPopUp
                elementId={presentation.product_presentation_id || ''}
                queryKey={['products']}
                deleteFn={async (id) => { await deleteProductPresentation(Number(id)); }}
                elementName="en envase"
                size="icon"
                successMsgDescription="El envase ha sido eliminado correctamente."
                errorMsgDescription="No se pudo eliminar el envase."
                onSuccess={invalidateStock}
            />
        </div>
    );
};

export const calcProductCost = (product: Product): number =>
    (product.product_presentations ?? []).reduce((total, presentation) =>
        total + (presentation.lots ?? []).reduce((lotTotal, lot) =>
            lotTotal + (lot.stock ?? []).reduce((stockTotal, stock) =>
                stockTotal + ((lot.final_cost_per_unit ?? 0) * (stock.quantity ?? 0))
                , 0)
            , 0)
        , 0);

const StockQuickAddCell = ({ product }: { product: Product }) => {
    const invalidateStock = useInvalidateStockQueries();

    const hasStock = product.product_presentations?.some((p: any) =>
        p.lots?.some((lot: any) =>
            lot.stock?.some((s: any) => s.quantity > 0)
        )
    );

    const largestPresentation = product.product_presentations
        ?.filter((p: any) => !p.deleted_at)
        .slice()
        .sort((a: any, b: any) => (a.sort_order ?? 0) - (b.sort_order ?? 0))[0];

    const createLotMutation = useMutation({
        mutationFn: async (data: { lot: Lot; stock: Stock[]; lotContainersStock: LotContainersStock[]; extraCosts: Pick<LotExtraCost, "extra_cost_preset_id" | "extra_cost_name" | "cost_per_unit">[] }) => {
            const unassignedStock = getUnassignedStock(data.lot, data.stock);
            if (unassignedStock) data.stock.push(unassignedStock as Stock);
            return await createLot(data.lot, data.stock, data.lotContainersStock, data.extraCosts);
        },
        onSuccess: () => {
            invalidateStock();
            toast.success('Lote creado correctamente');
        },
        onError: (error: any) => {
            toast.error('Error al crear el lote: ' + (error?.message ?? 'Error desconocido'));
        },
    });

    return (
        <div className="flex items-center gap-2">
            <span className={hasStock ? 'text-green-400' : 'text-red-400'}>
                {hasStock ? 'Sí' : 'No'}
            </span>
            <AddLotBtn
                onAddElement={(lot, stock, lotContainersStock, extraCosts) =>
                    createLotMutation.mutate({ lot, stock, lotContainersStock, extraCosts })
                }
                loading={createLotMutation.isLoading}
                initialProduct={product}
                initialProductPresentation={largestPresentation}
                trigger={
                    <Button size="icon" variant="ghost" className="h-5 w-5 text-muted-foreground hover:text-foreground">
                        <Plus className="h-3 w-3" />
                    </Button>
                }
            />
        </div>
    );
};

const columnHelper = createColumnHelper<Product>()

const buildColumns = () => [
    // Nombre
    columnHelper.accessor("nameAndCode", {
        header: () => <HeaderCell>Titulo</HeaderCell>,
        cell: (info) => {
            const { name } = info.getValue() as { name: string; short_code: number | null };
            return (
                <div className="font-medium">{sliceLongNames(40, name)}</div>
            )
        },
        footer: (info) => info.column.id,
    }),

    // Rubro
    columnHelper.accessor((row) => row.categories?.category_name ?? "--", {
        id: "category",
        header: () => <HeaderCell>Rubro</HeaderCell>,
        cell: (info) => info.getValue(),
        footer: (info) => info.column.id,
    }),

    // Categoría
    columnHelper.accessor((row) => row.sub_categories?.sub_category_name ?? "--", {
        id: "sub_category",
        header: () => <HeaderCell>Categoría</HeaderCell>,
        cell: (info) => info.getValue(),
        footer: (info) => info.column.id,
    }),

    // Marca
    columnHelper.accessor((row) => row.brands?.brand_name ?? "--", {
        id: "brand",
        header: () => <HeaderCell>Marca</HeaderCell>,
        cell: (info) => info.getValue(),
        footer: (info) => info.column.id,
    }),

    // Código de barras
    // columnHelper.accessor("barcode", {
    //     header: () => <HeaderCell>Barcode</HeaderCell>,
    //     cell: (info) => info.getValue() ?? "--",
    //     footer: (info) => info.column.id,
    // }),

    // Control de stock
    // columnHelper.accessor("allow_stock_control", {
    //     header: () => <HeaderCell>Con control de stock</HeaderCell>,
    //     cell: (info) => (info.getValue() ? "Sí" : "No"),
    //     footer: (info) => info.column.id,
    // }),

    // columnHelper.accessor("lots", {
    //     header: () => <HeaderCell>Tiene stock</HeaderCell>,
    //     cell: (info) => (Array.isArray(info.getValue()) && (info.getValue()?.length ?? 0) > 0 ? "Sí" : "No"),
    //     footer: (info) => info.column.id,
    // }),

    // Control de lotes
    // columnHelper.accessor("lot_control", {
    //     header: () => <HeaderCell>Lotes</HeaderCell>,
    //     cell: (info) => (info.getValue() ? "Sí" : "No"),
    //     footer: (info) => info.column.id,
    // }),

    // Stock
    columnHelper.accessor("product_presentations", {
        header: () => <HeaderCell>Stock</HeaderCell>,
        cell: (info) => <StockQuickAddCell product={info.row.original} />,
        footer: (info) => info.column.id,
    }),


    // Costo total del producto
    columnHelper.accessor("product_id", {
        id: "costo_total",
        header: () => <HeaderCell>Dinero en mercadería</HeaderCell>,
        cell: (info) => {
            const cost = calcProductCost(info.row.original);
            return (
                <span className="font-medium tabular-nums">
                    {cost.toLocaleString('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 })}
                </span>
            );
        },
        footer: (info) => info.column.id,
    }),

    // Fecha creación
    columnHelper.accessor("created_at", {
        header: () => <HeaderCell>Creado</HeaderCell>,
        cell: (info) =>
            info.getValue()
                ? new Date(info.getValue() as string).toLocaleDateString("es-AR")
                : "--",
        footer: (info) => info.column.id,
    }),

    columnHelper.accessor('product_id', {
        header: () => <HeaderCell>Acciones</HeaderCell>,
        cell: info => <ProductActionsCell product={info.row.original} />,
        footer: info => info.column.id,
    }),
]

// FIXME DEberia ser igual que en la tabla del loadOrder UNIFICAR

const lotColumnHelper = createColumnHelper<ProductPresentation>();


//  product_presentation_id: number;
//     product_presentation_name: string;
//     product_id: number;
//     short_code: number;
//     created_at: string;

//     bulk_quantity_equivalence: number | null;


//     lots?: Lot[];

const lotColumns = [
    lotColumnHelper.accessor("product_presentation_name", {
        header: "Envase",
        cell: (info) => {
            const presentation = info.row.original;
            return (
                <div>
                    <div>{sliceLongNames(35, info.getValue() ?? "--")}</div>
                    {/* DEV */}
                    <span className="text-xs text-orange-400 font-mono">Stock compartido:{presentation.auto_stock_calc ? "Sí" : "No"} </span>
                    {presentation.product_presentation_id != null && (
                        <PresentationShortCodeQuickEdit
                            presentationId={presentation.product_presentation_id as number}
                            currentShortCode={presentation.short_code ?? null}
                        />
                    )}
                </div>
            );
        },
    }),

    lotColumnHelper.accessor("bulk_quantity_equivalence", {
        header: "Unidad/Kg por envase",
        cell: info => {
            const value = info.getValue() as string | null;
            return value ? value : "--";
        },
    }),

    lotColumnHelper.accessor("lots", {
        header: () => (
            <div className="flex items-center gap-1">
                <span>Stock</span>
                <InfoTooltip message="Cantidad disponible por lote y ubicación. Podés mover, mermar o consultar el historial desde acá." />
            </div>
        ),
        cell: info => {
            const lots: Lot[] = info.getValue() as Lot[];
            const presentation = info.row.original;
            const productPresentationId = presentation.product_presentation_id;
            const productName: string = (info.row as any).parentOriginal?.product_name ?? '';
            console.log('Rendering stock cell for lots', productPresentationId);

            const allLotsEmpty = lots.every(lot => {
                const totalStock = lot.stock?.reduce((acc, stockItem) => acc + (stockItem.quantity || 0), 0) || 0;
                return totalStock <= 0;
            });

            const hasNoStock = !presentation.auto_stock_calc && allLotsEmpty;
            const insufficientForPresentation = presentation.auto_stock_calc && allLotsEmpty;

            if (hasNoStock || insufficientForPresentation) {
                return <div className='flex flex-col gap-1'>
                    {insufficientForPresentation && (
                        <p className="text-xs text-amber-500">Stock insuficiente para armar este envase</p>
                    )}
                    {lots.map((lot) => (
                        <div key={lot.lot_id} className='flex items-center gap-2'>
                            <Label>Lote: {formatDate(lot.created_at)}</Label>
                            <SalesHistory lotId={lot.lot_id || null} />
                        </div>
                    ))}
                </div>
            };
            return <div className='min-w-[270px]'>
                <LotsAndStockProductPresentationTableCell
                    lots={lots as (Lot & { product_presentation_id: number })[]}
                    productPresentationId={productPresentationId}
                    productName={productName}
                    productPresentation={presentation}
                />
            </div>

        }
    }),

    // lotColumnHelper.accessor("lots", {
    //     header: "Vacíos",
    //     cell: info => {
    //         const lots: Lot[] = info.getValue() as Lot[];
    //         return <div className='min-w-[270px] '>
    //             <LotContainersProductPresentationTableCell lots={lots} />
    //         </div>
    //     }
    // }),

    // lotColumnHelper.accessor("stockData", {
    //     header: "Mover Stock",
    //     cell: info => {
    //         const stockData = info.getValue() as {
    //             stock?: Stock;
    //             lot_number: number,
    //             lot_id: number,
    //             totalQty: number | null,
    //         };

    //         if (!stockData.stock) return <span>--</span>;



    //         return <div className='flex  gap-2'>
    //             <StockMovement
    //                 lotId={stockData.lot_id}
    //                 aditionalQueryKey={["products"]}
    //             />

    //             <SalesStockHistory lotId={stockData.lot_id} />
    //             <SalesHistory lotId={stockData.lot_id} />
    //         </div>
    //     }
    // }),

    // lotColumnHelper.accessor("stockData", {
    //     header: "Precios",
    //     cell: (info) => {
    //         const stockData = info.getValue() as {
    //             purchase_cost_per_unit: number | null;
    //             stock?: Stock;
    //             lot_number: number,
    //             lot_id: number,
    //         };


    //         if (!stockData) return <span>--</span>;

    //         const { stock } = stockData;
    //         const isStore = !!stock?.store_id;

    //         return isStore ? (
    //             <ManageStockPrices
    //                 hasCost={stockData.purchase_cost_per_unit != null && stockData.purchase_cost_per_unit > 0}
    //                 loadOrderId={123} // 👈 ID real
    //                 storeId={stock?.store_id ?? null}
    //                 productId={stock?.product_id ?? 0}
    //                 lotNumber={stockData.lot_number ?? 0}
    //                 stockId={stock?.stock_id || 0}
    //                 cost_per_unit={stockData.purchase_cost_per_unit ?? 0}
    //                 lotId={stockData.lot_id ?? 0}
    //             />
    //         ) : (
    //             <span>Sin precios</span>
    //         );
    //     },
    // }),


    lotColumnHelper.accessor("product_presentation_id", {
        header: "Acciones",
        cell: info => {
            const productName: string = (info.row as any).parentOriginal?.product_name ?? '';
            return (
                <PresentationActionsCell
                    presentation={info.row.original}
                    productName={productName}
                />
            );
        },
        footer: info => info.column.id,
    }),
];

// <StockMovement
//                     loadOrderId={Number(loadOrderId)}
//                     lot={lot as Lot}
//                     stocks={stocks}
//                   />


export function ProductTableRenderer({
    defaultData,
}: {
    defaultData: any[];
}) {

    const columns = useMemo(() => buildColumns(), []);

    console.log('[ProductTableRenderer] first row:', defaultData[0]);

    const [searchParams, setSearchParams] = useSearchParams();
    const pageIndex = Math.max(0, Number(searchParams.get('page') ?? 1) - 1);
    const pageSize = Number(searchParams.get('size') ?? 10);

    const pagination = { pageIndex, pageSize };

    const setPagination = (updater: any) => {
        const next = typeof updater === 'function' ? updater(pagination) : updater;
        setSearchParams(prev => {
            const p = new URLSearchParams(prev);
            p.set('page', String(next.pageIndex + 1));
            p.set('size', String(next.pageSize));
            return p;
        }, { replace: true });
    };

    const [expanded, setExpanded] = useState<ExpandedState>(() => {
        try {
            const saved = localStorage.getItem('stock_table_expanded');
            return saved ? JSON.parse(saved) : {};
        } catch {
            return {};
        }
    });

    const handleExpandedChange = (updater: any) => {
        setExpanded(prev => {
            const next = typeof updater === 'function' ? updater(prev) : updater;
            localStorage.setItem('stock_table_expanded', JSON.stringify(next));
            return next;
        });
    };

    const table = useReactTable({
        data: defaultData,
        columns,
        getCoreRowModel: getCoreRowModel(),
        getPaginationRowModel: getPaginationRowModel(),
        onPaginationChange: setPagination,
        onExpandedChange: handleExpandedChange,
        autoResetPageIndex: false,
        state: {
            pagination,
            expanded,
        },
        getRowId: (row: any) => String(row.product_id),
        // lots are a different type (Lot[]), so coerce types to satisfy the table generics
        getSubRows: (row: any) => (row.product_presentations ?? []) as unknown as Product[],  // return the children array as sub-rows
    })

    return (
        <>
            <Table>
                <TableHeader>
                    {table.getHeaderGroups().map(headerGroup => (
                        <TableRow key={headerGroup.id}>
                            {headerGroup.headers.map(header => (
                                <TableHead key={header.id} className={header.column.id === 'costo_total' ? 'w-[150px]' : undefined}>
                                    {header.isPlaceholder
                                        ? null
                                        : flexRender(
                                            header.column.columnDef.header,
                                            header.getContext()
                                        )}
                                </TableHead>
                            ))}
                        </TableRow>
                    ))}
                </TableHeader>
                <TableBody>
                    {table.getRowModel().rows.map(row => (
                        <React.Fragment key={row.id}>
                            <TableRow>
                                {row.getVisibleCells().map(cell => (
                                    <TableCell key={cell.id} className={cell.column.id === 'costo_total' ? 'w-[150px]' : undefined}>
                                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                                    </TableCell>
                                ))}

                                <TableCell>
                                    {row.getCanExpand() && (
                                        <button className="cursor-pointer" onClick={row.getToggleExpandedHandler()}>
                                            {row.getIsExpanded() ? <ChevronDown className='w-4 h-4' /> : <ChevronRight className='w-4 h-4' />}
                                        </button>
                                    )}
                                </TableCell>
                            </TableRow>

                            {row.getIsExpanded() && (
                                <TableRow>
                                    <TableCell colSpan={columns.length + 1}>
                                        <Table>
                                            <TableHeader>
                                                <TableRow>
                                                    {lotColumns.map((col, idx) => (
                                                        <TableHead key={idx}>
                                                            {typeof col.header === 'function' ? (col.header as () => React.ReactNode)() : col.header as React.ReactNode}
                                                        </TableHead>
                                                    ))}
                                                </TableRow>
                                            </TableHeader>
                                            <TableBody>
                                                {[...(row.original.product_presentations ?? [])].sort((a: ProductPresentation, b: ProductPresentation) => (a.sort_order ?? 0) - (b.sort_order ?? 0)).map((presentation: ProductPresentation, idx: number) => (
                                                    <TableRow key={idx} className={presentation.auto_stock_calc ? "bg-blue-50/40" : "bg-orange-50/40"}>
                                                        {lotColumns.map((col: any, j) => (
                                                            <TableCell key={j}>
                                                                {typeof col.cell === "function"
                                                                    ? col.cell({ getValue: () => presentation[col.accessorKey as keyof ProductPresentation], row: { original: presentation, parentOriginal: row.original } })
                                                                    : presentation[col.accessorKey as keyof ProductPresentation]}
                                                            </TableCell>
                                                        ))}
                                                    </TableRow>
                                                ))}
                                            </TableBody>
                                        </Table>
                                    </TableCell>
                                </TableRow>
                            )}
                        </React.Fragment>
                    ))}
                </TableBody>
                <TableFooter>
                    <TableRow>
                        <TableHead colSpan={table.getAllColumns().length}>
                            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-2">

                                {/* Info de páginas */}
                                <div className="text-sm text-muted-foreground">
                                    Página{" "}
                                    <strong>
                                        {table.getState().pagination.pageIndex + 1} de {table.getPageCount()}
                                    </strong>{" "}
                                    | Mostrando{" "}
                                    {table.getState().pagination.pageSize * table.getState().pagination.pageIndex + 1}
                                    –
                                    {Math.min(
                                        (table.getState().pagination.pageIndex + 1) * table.getState().pagination.pageSize,
                                        table.getRowCount()
                                    )}{" "}
                                    de {table.getRowCount()} registros
                                </div>

                                {/* Controles de paginación */}
                                <div className="flex items-center gap-2">
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => table.firstPage()}
                                        disabled={!table.getCanPreviousPage()}
                                    >
                                        {"<<"}
                                    </Button>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => table.previousPage()}
                                        disabled={!table.getCanPreviousPage()}
                                    >
                                        {"<"}
                                    </Button>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => table.nextPage()}
                                        disabled={!table.getCanNextPage()}
                                    >
                                        {">"}
                                    </Button>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => table.lastPage()}
                                        disabled={!table.getCanNextPage()}
                                    >
                                        {">>"}
                                    </Button>
                                </div>

                                {/* Selector de tamaño de página */}
                                <div className="flex items-center gap-2">
                                    <span className="text-sm">Filas por página:</span>
                                    <select
                                        className="border rounded-md p-1 text-sm"
                                        value={table.getState().pagination.pageSize}
                                        onChange={(e) => table.setPageSize(Number(e.target.value))}
                                    >
                                        {[5, 10, 20, 30, 40, 50].map((pageSize) => (
                                            <option key={pageSize} value={pageSize}>
                                                {pageSize}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                        </TableHead>
                    </TableRow>
                </TableFooter>

            </Table>
            <div className="h-4" />

        </>
    )
}

