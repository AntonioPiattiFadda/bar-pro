import { Plus } from "lucide-react";
import { AddLocationDialog } from "./AddLocationDialog";

export const AddLocationGhostNode = ({ orgId }: { orgId: string }) => (
  <div className="flex flex-col items-center gap-0">
    <AddLocationDialog
      orgId={orgId}
      trigger={
        <div
          className="flex flex-col items-center justify-center gap-2 bg-white border border-dashed border-gray-200 rounded-xl w-52 cursor-pointer group hover:border-gray-300 hover:bg-gray-50 transition-all duration-150"
          style={{ minHeight: "112px" }}
        >
          <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-gray-50 border border-gray-200 group-hover:bg-gray-100 transition-colors">
            <Plus className="h-4 w-4 text-gray-400 group-hover:text-gray-500" />
          </div>
          <span className="text-[11px] font-medium text-gray-400 group-hover:text-gray-500 transition-colors">
            Nueva locación
          </span>
        </div>
      }
    />
    <div className="w-px h-6 opacity-0" />
    <div className="h-9 opacity-0" />
  </div>
);
