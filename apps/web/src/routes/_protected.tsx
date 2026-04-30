import { Navigate, Outlet } from "react-router";
import { useMe } from "@/api/queries";

export default function ProtectedRoute() {
  const { data: user, isLoading, isError } = useMe();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-bg">
        <div className="size-10 animate-spin rounded-full border-2 border-[#a855f7] border-t-transparent" />
      </div>
    );
  }

  if (isError || !user) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
}
