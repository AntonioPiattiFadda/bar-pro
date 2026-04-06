import { useAppSelector } from "@/hooks/useUserData";
import { Navigate, Outlet } from "react-router-dom";

const SuperAdminAuth = () => {
  const { role } = useAppSelector((state) => state.user);

  if (!role) return null;

  if (role !== "SUPERADMIN") {
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
};

export default SuperAdminAuth;
