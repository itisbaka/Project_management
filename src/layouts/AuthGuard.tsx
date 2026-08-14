import { Navigate, Outlet } from "react-router-dom";
import { useEffect, useState } from "react";
import { apiGetCurrentUser } from "../app/apiClient";

export function AuthGuard() {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);

  useEffect(() => {
    let mounted = true;

    const checkAuth = async () => {
      const result = await apiGetCurrentUser();

      if (!mounted) return;

      setIsAuthenticated(result.ok);
    };

    checkAuth();

    return () => {
      mounted = false;
    };
  }, []);

  if (isAuthenticated === null) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface">
        <div className="text-ink-muted">Loading...</div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
}