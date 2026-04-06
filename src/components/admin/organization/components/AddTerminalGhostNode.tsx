import { Plus } from "lucide-react";
import { AddTerminalDialog } from "./AddTerminalDialog";

export const AddTerminalGhostNode = ({
  orgId,
  locationId,
  locationName,
  hasMaster,
}: {
  orgId: string;
  locationId: number;
  locationName: string;
  hasMaster: boolean;
}) => (
  <div className="flex flex-col items-center gap-0">
    <div className="w-px h-4 bg-gray-200" />
    <AddTerminalDialog
      orgId={orgId}
      locationId={locationId}
      locationName={locationName}
      hasMaster={hasMaster}
      trigger={
        <div className="flex items-center gap-2 bg-white border border-dashed border-gray-200 rounded-lg px-3 py-2 w-40 cursor-pointer group hover:border-gray-300 hover:bg-gray-50 transition-all duration-150">
          <div className="flex items-center justify-center w-6 h-6 rounded-md bg-gray-50 border border-gray-200 group-hover:bg-gray-100 transition-colors">
            <Plus className="h-3 w-3 text-gray-400 group-hover:text-gray-500" />
          </div>
          <span className="text-[11px] font-medium text-gray-400 group-hover:text-gray-500 transition-colors">
            Nueva caja
          </span>
        </div>
      }
    />
  </div>
);
