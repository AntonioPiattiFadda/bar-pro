import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAppSelector } from "@/hooks/useUserData";
import { useUserSession } from "@/hooks/useUserSession";
import { Bug } from "lucide-react";

const DebugUserBtn = () => {
  const [open, setOpen] = useState(false);
  const userProfile = useAppSelector((state) => state.user);
  const { userSession } = useUserSession();

  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => setOpen(true)}
        className="text-muted-foreground hover:text-foreground"
        title="Debug: datos del usuario"
      >
        <Bug className="w-4 h-4" />
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Bug className="w-4 h-4" />
              Debug — Usuario logueado
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 text-sm">
            <section>
              <h3 className="font-semibold text-foreground mb-2">
                Redux Store — UserProfile
              </h3>
              <pre className="bg-muted rounded-md p-3 overflow-x-auto text-xs text-muted-foreground whitespace-pre-wrap break-all">
                {JSON.stringify(userProfile, null, 2)}
              </pre>
            </section>

            <section>
              <h3 className="font-semibold text-foreground mb-2">
                Supabase Session
              </h3>
              <pre className="bg-muted rounded-md p-3 overflow-x-auto text-xs text-muted-foreground whitespace-pre-wrap break-all">
                {userSession
                  ? JSON.stringify(
                    {
                      access_token: userSession.access_token?.slice(0, 40) + "…",
                      token_type: userSession.token_type,
                      expires_at: userSession.expires_at,
                      user: userSession.user,
                    },
                    null,
                    2
                  )
                  : "No session"}
              </pre>
            </section>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default DebugUserBtn;
