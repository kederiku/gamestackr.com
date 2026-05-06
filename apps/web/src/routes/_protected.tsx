import { Navigate, Outlet, useLocation } from "react-router";
import { useMe } from "@/api/queries";
import { LoadingSpinner } from "@/components/LoadingSpinner";

export default function ProtectedRoute() {
  const location = useLocation();
  const { data: user, isLoading, isError } = useMe();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-bg">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (isError || !user) {
    const next = `${location.pathname}${location.search}`;
    return <Navigate to={`/login?next=${encodeURIComponent(next)}`} replace />;
  }

  return <Outlet />;
}
