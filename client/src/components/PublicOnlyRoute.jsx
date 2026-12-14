import { useEffect } from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { prefetchRouteModules } from '../lib/routeLoaders';

export function PublicOnlyRoute() {
  const { isAuthenticated } = useAuth();

  useEffect(() => {
    prefetchRouteModules('/');
  }, []);

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
}
