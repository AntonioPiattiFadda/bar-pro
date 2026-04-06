import type { OrgUser } from "@/service/organizations";
import { User } from "lucide-react";

const ROLE_LABEL: Record<string, string> = {
  OWNER: "Dueño",
  MANAGER: "Gerente",
  EMPLOYEE: "Empleado",
};

export const OrgUsersSection = ({ users }: { users: OrgUser[] }) => {
  if (users.length === 0) {
    return (
      <p className="text-xs text-muted-foreground/50 italic">Sin usuarios registrados</p>
    );
  }

  return (
    <div className="space-y-1.5">
      <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/50">
        Usuarios · {users.length}
      </p>
      <div className="flex flex-col gap-1">
        {users.map((u) => (
          <div key={u.id} className="flex items-center gap-2.5 py-1.5 px-2 rounded-lg bg-muted/40 border border-border/30">
            <div className="flex items-center justify-center w-6 h-6 rounded-full bg-[#1e3a8a]/10 border border-[#1e3a8a]/20 shrink-0">
              <User className="h-3 w-3 text-[#1e3a8a]" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-foreground truncate">{u.full_name}</p>
              <p className="text-[10px] text-muted-foreground truncate">{u.email}</p>
            </div>
            <span className={`shrink-0 text-[9px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded-full border ${u.role === "OWNER"
              ? "bg-amber-50 text-amber-700 border-amber-200"
              : "bg-gray-100 text-gray-500 border-gray-200"
              }`}>
              {ROLE_LABEL[u.role] ?? u.role}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};
