import type { Location } from "@/types/locations";
import type { StockTypeToShow } from "@/types";

type Category = { category_id: number; category_name: string };
type SubCategory = { sub_category_id: number; sub_category_name: string };

type Props = {
    stockTypeToShow: StockTypeToShow;
    locationFilter: Pick<Location, "location_id" | "name" | "type"> | "NO_LOCATION" | null;
    catParam: string | null;
    subParam: string | null;
    categories: Category[];
    subCategories: SubCategory[];
    totalCost: number;
};

export const buildContextParts = ({
    stockTypeToShow,
    locationFilter,
    catParam,
    subParam,
    categories,
    subCategories,
}: Omit<Props, "totalCost">): { base: string; detail: string | null } => {
    // Base según tipo de stock / location
    let base: string;
    if (locationFilter && locationFilter !== "NO_LOCATION") {
        base = `Dinero en mercadería de ${locationFilter.name}`;
    } else if (stockTypeToShow === "STOCK") {
        base = "Dinero en stock";
    } else if (stockTypeToShow === "SOLD") {
        base = "Dinero en vendidos";
    } else {
        base = "Dinero total en mercadería";
    }

    // Contexto de rubro / subcategoría
    const parts: string[] = [];
    if (catParam && catParam !== "NONE") {
        const cat = categories.find((c) => c.category_id === Number(catParam));
        if (cat) parts.push(cat.category_name);
    } else if (catParam === "NONE") {
        parts.push("sin rubro");
    }
    if (subParam && subParam !== "NONE") {
        const sub = subCategories.find((s) => s.sub_category_id === Number(subParam));
        if (sub) parts.push(sub.sub_category_name);
    } else if (subParam === "NONE") {
        parts.push("sin categoría");
    }

    return { base, detail: parts.length > 0 ? parts.join(" / ") : null };
};

export const buildContextLabel = (props: Omit<Props, "totalCost">): string => {
    const { base, detail } = buildContextParts(props);
    return detail ? `${base} · ${detail}:` : `${base}:`;
};

export const StockCostLabel = (props: Props) => {
    if (props.stockTypeToShow === "NO-STOCK") return null;

    const label = buildContextLabel(props);

    return (
        <div className="text-sm">
            <span className="text-muted-foreground">{label} </span>
            <span className="font-semibold tabular-nums">
                {props.totalCost.toLocaleString("es-AR", {
                    style: "currency",
                    currency: "ARS",
                    maximumFractionDigits: 0,
                })}
            </span>
        </div>
    );
};
