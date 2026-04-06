import { SidebarTrigger } from "@/components/ui/sidebar";
import { useAppSelector } from "@/hooks/useUserData";
import { getUserDataByUid } from "@/service/profiles";
import { setUser } from "@/stores/userSlice";
import type { UserProfile } from "@/types/users";
import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { useDispatch } from "react-redux";
import UserData from "./UserData";
import { Button } from "@/components/ui/button";

export const Header = () => {
  const dispatch = useDispatch();
  // const navigate = useNavigate();



  //In this component fetch the user data if the store does not have it
  const { data: userData } = useQuery<UserProfile | null>({
    queryKey: ["user-data"],
    queryFn: async () => {
      const result = await getUserDataByUid();
      return result.data as UserProfile | null;
    },
  });

  useEffect(() => {
    if (userData) {
      dispatch(setUser(userData));
    }
  }, [dispatch, userData]);

  const { role } = useAppSelector((state) => state.user);

  if (!role) {
    return null;
  }

  if (role === "EMPLOYEE") {
    return null;
  }

  const handleDownloadExe = async () => {
    const res = await fetch(
      "https://api.github.com/repos/AntonioPiattiFadda/market-store-releases/releases/latest"
    );
    const data = await res.json();
    const downloadUrl = data.assets?.find((a: { name: string; browser_download_url: string }) =>
      a.name.endsWith(".exe")
    )?.browser_download_url;
    if (downloadUrl) {
      window.open(downloadUrl);
    }
  };

  return (
    <header
      // style={{
      //   borderBottom: `1px solid ${STORES_COLORS[selectedStoreIndex % STORES_COLORS.length]}`,
      // }}
      className="h-header flex items-center border-b border-border bg-card shadow-sm"
    >
      <div className="flex items-center justify-between px-4 md:px-6 w-full">
        <div className="flex items-center gap-4">
          <SidebarTrigger className="md:hidden" />
          <div className="hidden md:block">
            <h1 className="text-xl font-semibold text-foreground">
              Panel de Control
            </h1>
            <p className="text-sm text-muted-foreground">
              Gestiona tu inventario y ventas
            </p>
          </div>
        </div>

        <Button onClick={handleDownloadExe}>Descargar .exe</Button>

        {/*  {role === "SUPERADMIN" && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate("/superadmin")}
            className="gap-2 border-amber-400/40 text-amber-400 hover:bg-amber-400/10 hover:text-amber-300"
          >
            <ShieldCheck className="h-4 w-4" />
            Superadmin
          </Button>
        )} */}


        {/* <Chatbot /> */}

        <UserData userData={userData || null} />


      </div>
    </header>
  );
};
