import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { LoadingState } from './ui/LoadingState';

export function PublicOnlyRoute() {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <LoadingState
        fullScreen
        label="Loading OpsPulse..."
        slowHint="Waking up the OpsPulse API server — first visit after inactivity may take 30–50 seconds."
      />
    );
  }

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
}
