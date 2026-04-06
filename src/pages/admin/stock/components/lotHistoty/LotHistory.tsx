import { Button } from "@/components/ui/button";
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetHeader,
    SheetTitle,
    SheetTrigger,
} from "@/components/ui/sheet";
import { TrendingUp } from "lucide-react";
import { useState } from "react";
import LotHistoryData from "./LotHistoryData";

const LotHistory = ({ lotId }: { lotId: number | null }) => {
    const [open, setOpen] = useState(false);

    return (
        <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
                <Button variant="outline" disabled={!lotId}>
                    <TrendingUp className="h-4 w-4" />
                </Button>
            </SheetTrigger>

            <SheetContent
                side="bottom"
                className="h-fit max-h-[90vh] p-0 flex flex-col overflow-y-auto"
                onInteractOutside={(e) => e.preventDefault()}
            >
                <div className="border-b px-6 py-4 shrink-0">
                    <SheetHeader>
                        <SheetTitle>Ciclo de vida del lote</SheetTitle>
                        <SheetDescription>Lote #{lotId ?? "—"}</SheetDescription>
                    </SheetHeader>
                </div>

                {open && lotId && (
                    <LotHistoryData lotId={lotId} />
                )}
            </SheetContent>
        </Sheet>
    );
};

export default LotHistory;
