import { Check, Loader2 } from "lucide-react";

export const StatusRow = ({
  icon,
  label,
  sub,
}: {
  icon: "check" | "loading";
  label: string;
  sub?: string;
}) => (
  <div
    className={`flex items-center gap-2 px-3 py-2 rounded-lg border ${
      icon === "check" ? "bg-green-50 border-green-200" : "bg-gray-50 border-gray-200"
    }`}
  >
    {icon === "check" ? (
      <Check className="h-4 w-4 text-green-600 shrink-0" />
    ) : (
      <Loader2 className="h-4 w-4 animate-spin text-gray-400 shrink-0" />
    )}
    <div>
      <p className={`text-xs font-semibold ${icon === "check" ? "text-green-700" : "text-gray-500"}`}>
        {label}
      </p>
      {sub && <p className="text-[10px] text-green-500">{sub}</p>}
    </div>
  </div>
);
