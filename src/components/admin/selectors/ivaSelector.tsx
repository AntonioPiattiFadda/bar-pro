import { Button } from "@/components/ui/button";
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectLabel,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { useQuery } from "@tanstack/react-query";
import { X } from "lucide-react";
import {
    createContext,
    useContext,
    type ReactNode
} from "react";

import { getIva } from "@/service/iva";
import type { Iva } from "@/types/iva";

// ---------- Context ----------
interface IvaSelectorContextType {
    value: Iva | null;
    onChange: (iva: Iva | null) => void;
    disabled: boolean;
    ivas: Iva[];
    isLoading: boolean;
}

const IvaSelectorContext = createContext<IvaSelectorContextType | null>(null);

function useIvaSelectorContext() {
    const ctx = useContext(IvaSelectorContext);
    if (!ctx) throw new Error("IvaSelector components must be used inside Root");
    return ctx;
}

// ---------- Root ----------
interface RootProps {
    value: Iva | null;
    onChange: (iva: Iva | null) => void;
    disabled?: boolean;
    children: ReactNode;
    storeId?: number | null;
}

const IvaSelectorRoot = ({ value, onChange, disabled = false, children }: RootProps) => {
    const { data: ivas, isLoading, isError } = useQuery({
        queryKey: ["iva"],
        queryFn: async () => {
            const response = await getIva();
            return response.ivas;
        },
        enabled: true,
    });

    if (isError) {
        return <div>Error al cargar IVA.</div>;
    }

    return (
        <IvaSelectorContext.Provider value={{ value, onChange, disabled, ivas: ivas ?? [], isLoading }}>
            <div className="flex items-center gap-2 w-full h-10">{children}</div>
        </IvaSelectorContext.Provider>
    );
};

// ---------- Select ----------
const SelectIva = ({ children }: { children?: ReactNode }) => {
    const { value, onChange, disabled, ivas, isLoading } = useIvaSelectorContext();

    if (isLoading) {
        return <Input className="h-10" placeholder="Buscando IVA..." disabled />;
    }

    return (
        <>
            <div className="flex w-full border border-gray-200 rounded-md">
                <Select
                    disabled={disabled}
                    value={value?.iva_id?.toString() ?? ""}
                    onValueChange={(val) => {
                        const m = ivas.find((m) => m.iva_id === Number(val)) || null;
                        onChange(m);
                    }}
                >
                    <SelectTrigger className="h-11 w-full border-none">
                        <SelectValue placeholder="Seleccionar IVA" />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectGroup>
                            <SelectLabel>IVA</SelectLabel>
                            {ivas.map((m) => (
                                <SelectItem key={m.iva_id} value={m.iva_id.toString()}>
                                    {`${m.iva_percentage}%`}
                                </SelectItem>
                            ))}
                        </SelectGroup>
                    </SelectContent>
                </Select>
            </div>
            {children}
        </>
    );
};

// -------- Cancel ----------
const CancelIvaSelection = () => {
    const { value, onChange } = useIvaSelectorContext();

    return value ? (
        <Button
            variant="ghost"
            size="icon"
            onClick={() => onChange(null)}
            className="text-red-500 hover:text-red-700 h-9"
        >
            <X className="w-5 h-5" />
        </Button>
    ) : null;
};

// ---------- Exports ----------
export {
    CancelIvaSelection,
    IvaSelectorRoot,
    SelectIva,
};
