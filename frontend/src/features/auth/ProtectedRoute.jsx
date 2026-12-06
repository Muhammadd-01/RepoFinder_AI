import { Navigate, Outlet, useLocation } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { useAuth } from "./authContext";

export default function ProtectedRoute() {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-[50dvh] items-center justify-center text-muted" role="status">
        <Loader2 aria-hidden className="size-5 animate-spin" />
        <span className="sr-only">Loading your account…</span>
      </div>
    );
  }
  if (!user) {
    const from = `${location.pathname}${location.search}`;
    return <Navigate to={`/login?next=${encodeURIComponent(from)}`} replace />;
  }
  return <Outlet />;
}
