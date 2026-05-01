import { Navigate, Outlet, useLocation } from "react-router";
import { useMe } from "@/api/queries";

export default function ProtectedRoute() {
  const location = useLocation();
  const { data: user, isLoading, isError } = useMe();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-bg">
        <div className="size-10 animate-spin rounded-full border-2 border-[#a855f7] border-t-transparent" />
      </div>
    );
  }

  if (isError || !user) {
    const next = `${location.pathname}${location.search}`;
    return <Navigate to={`/login?next=${encodeURIComponent(next)}`} replace />;
  }

  return <Outlet />;
}
