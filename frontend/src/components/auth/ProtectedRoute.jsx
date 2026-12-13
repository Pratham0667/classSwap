import { Navigate, Outlet } from "react-router-dom";
import LoadingState from "../common/LoadingState.jsx";
import { useAuth } from "../../context/AuthContext.jsx";

export default function ProtectedRoute({ roles, children }) {
  const { isAuthenticated, authLoading, user } = useAuth();

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <LoadingState label="Verifying session..." />
      </div>
    );
  }

  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (roles?.length && !roles.includes(user?.role)) return <Navigate to="/unauthorized" replace />;

  return children ?? <Outlet />;
}
