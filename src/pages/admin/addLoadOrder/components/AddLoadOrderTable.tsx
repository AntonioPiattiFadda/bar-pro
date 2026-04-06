import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { LotExtraCost } from "@/types/lotExtraCosts";
import type { Lot } from "@/types/lots";
import { useEffect, useRef, useState } from "react";
import { DeleteTableElementPopUp } from "../../../../components/admin/deleteTableElementPopUp";
// import { LotContainerSelector } from "./lotContainerSelectorUNUSED";
import type { LotContainersStock } from "@/types/lotContainersStock";
import type { Stock } from "@/types/stocks";
import { AddLotBtn } from "../../stock/components/lotBtns/addLotBtn";

type EditableCellProps = {
  value: string | number | null | undefined;
  type?: "text" | "number" | "date";
  disabled?: boolean;
  placeholder?: string;
  align?: "left" | "right" | "center";
  onSave: (value: string) => void;
  unit?: string;
};
function EditableCell({
  value,
  type = "text",
  disabled = false,
  placeholder = "-",
  align = "left",
  onSave,
  unit,
}: EditableCellProps) {
  const [open, setOpen] = useState(false);
  const [local, setLocal] = useState(
    value === null || value === undefined ? "" : String(value)
  );
  const inputRef = useRef<HTMLInputElement>(null);

  // Sincronizar valor y seleccionar al abrir
  useEffect(() => {
    if (open) {
      const val = value === null || value === undefined ? "" : String(value);
      setLocal(val);

      requestAnimationFrame(() => {
        if (inputRef.current) {
          inputRef.current.focus();
          inputRef.current.select();
        }
      });
    }
  }, [open, value]);

  const display =
    value === null || value === undefined || value === ""
      ? placeholder
      : `${unit ? ` ${unit} ` : ""}${String(value)}`;

  const handleSave = () => {
    onSave(local);
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          disabled={disabled}
          className={`w-full text-${align} hover:underline underline-offset-4 disabled:opacity-50`}
          onClick={() => setOpen(true)}
        >
          {display}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-64">
        <div className="flex flex-col gap-3">
          <Input
            ref={inputRef}
            type={type}
            value={local}
            onChange={(e) => setLocal(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleSave();
              }
            }}
          />
          <div className="flex gap-2 justify-end">
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={handleSave}>Guardar</Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}




// type LotContainerCellProps = {
//   assignments: Lot["lot_containers"] | undefined;
//   initialStock: number;
//   disabled?: boolean;
//   onSave: (assignments: Lot["lot_containers"]) => void;
// };

// function LotContainerCell({
//   assignments,
//   initialStock,
//   disabled = false,
//   onSave,
// }: LotContainerCellProps) {
//   console.log("onSave:", onSave);
//   const [open, setOpen] = useState(false);
//   const totalAssigned = (assignments ?? []).reduce(
//     (sum, a) => sum + (Number(a?.quantity) || 0),
//     0
//   );
//   const display =
//     totalAssigned > 0
//       ? `${totalAssigned}/${initialStock}`
//       : "Sin vacíos";

//   return (
//     <Popover open={open} onOpenChange={setOpen}>
//       <PopoverTrigger asChild>
//         <button
//           type="button"
//           disabled={disabled}
//           className="w-full text-left hover:underline underline-offset-4 disabled:opacity-50"
//           onClick={() => setOpen(true)}
//         >
//           {display}
//         </button>
//       </PopoverTrigger>
//       <PopoverContent className="w-[600px]">
//         <div className="flex flex-col gap-3">
//           {/* <LotContainerSelector
//             assignments={assignments ?? []}
//             initialQuantity={Number(initialStock) || 0}
//             disabled={disabled}
//             onChange={(next) => onSave(next)}
//           /> */}
//           <div className="flex gap-2 justify-end">
//             <Button variant="outline" onClick={() => setOpen(false)}>
//               Cerrar
//             </Button>
//           </div>
//         </div>
//       </PopoverContent>
//     </Popover>
//   );
// }

export const AddLoadOrderTable = ({
  loadOrderLots,
  onAddElementToLoadOrder,
  onUpdateLot,
  onDeleteLot,
}: {
  loadOrderLots: Lot[];
  onAddElementToLoadOrder: (lot: Lot, stock: Stock[], lotContainersStock: LotContainersStock[], extraCosts: Pick<LotExtraCost, "extra_cost_preset_id" | "extra_cost_name" | "cost_per_unit">[]) => void;
  onUpdateLot?: (index: number, patch: Partial<Lot>) => void;
  onDeleteLot?: (index: number) => void;
}) => {

  return (
    <div className="rounded-md overflow-x-auto">
      <Table>
        <TableCaption className="py-2 pb-6">
          <AddLotBtn onAddElement={onAddElementToLoadOrder} />
        </TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead className="w-10"></TableHead>
            <TableHead>Producto</TableHead>
            <TableHead className="text-right">Stock inicial</TableHead>
            <TableHead>Vencimiento</TableHead>
            <TableHead className="text-right">Compra / unidad</TableHead>
            <TableHead className="text-right">Costos extra</TableHead>
            <TableHead className="text-right">Final / unidad</TableHead>
          </TableRow>
        </TableHeader>

        <TableBody>
          {loadOrderLots.length > 0 ? (
            loadOrderLots.map((lot, index) => (
              <TableRow key={lot.lot_id ?? `${lot.product_id}-${index}`}>
                <TableCell>
                  <DeleteTableElementPopUp
                    elementId={index}
                    queryKey={["load-order-form-lots"]}
                    elementName={lot.product_name}
                    successMsgDescription="El lote fue eliminado del remito."
                    errorMsgDescription="No se pudo eliminar el lote del remito."
                    deleteFn={async () => {
                      onDeleteLot?.(index);
                      return true;
                    }}
                  />
                </TableCell>

                <TableCell>{lot.product_name || "-"}</TableCell>

                {/* Stock inicial */}
                <TableCell className="text-right">
                  <EditableCell
                    value={lot.initial_stock_quantity}
                    type="number"
                    align="right"
                    onSave={(val) => onUpdateLot?.(index, { initial_stock_quantity: Number(val) || 0 })}
                  />
                </TableCell>

                {/* Vencimiento */}
                <TableCell>
                  <EditableCell
                    value={lot.expiration_date}
                    type="date"
                    onSave={(val) => onUpdateLot?.(index, { expiration_date: val || null })}
                  />
                </TableCell>

                {/* Compra / unidad (read-only) */}
                <TableCell className="text-right text-sm">
                  {lot.purchase_cost_per_unit != null ? `$ ${lot.purchase_cost_per_unit}` : "-"}
                </TableCell>

                {/* Costos extra (read-only, count) */}
                <TableCell className="text-right text-sm text-muted-foreground">
                  {/* populated after adding lot via AddLotBtn */}
                  -
                </TableCell>

                {/* Final / unidad (read-only) */}
                <TableCell className="text-right text-sm font-medium">
                  {lot.final_cost_per_unit != null ? `$ ${lot.final_cost_per_unit}` : "-"}
                </TableCell>
              </TableRow>
            ))
          ) : (
            <TableRow>
              <TableCell colSpan={7} className="text-center translate-y-3">
                No hay lotes asignados
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  );
};
