interface SectionStatusBadgeProps {
  label: string;
  isConfigured: boolean;
  onClick: () => void;
}

export const SectionStatusBadge = ({ label, isConfigured, onClick }: SectionStatusBadgeProps) => (
  <button
    onClick={onClick}
    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium transition-opacity hover:opacity-75 ${
      isConfigured
        ? "bg-green-100 text-green-700"
        : "bg-gray-100 text-gray-500"
    }`}
  >
    <span className={`text-[10px] ${isConfigured ? "text-green-500" : "text-gray-400"}`}>
      {isConfigured ? "●" : "○"}
    </span>
    {label}
  </button>
);
