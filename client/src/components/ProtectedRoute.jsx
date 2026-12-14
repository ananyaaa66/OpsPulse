import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { LoadingState } from './ui/LoadingState';
import { ErrorState } from './ui/ErrorState';

export function ProtectedRoute() {
  const { isAuthenticated, isLoading, authError, refetchUser } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <LoadingState
        fullScreen
        label="Checking authentication..."
        slowHint="Waking up the OpsPulse API server — first visit after inactivity may take 30–50 seconds."
      />
    );
  }

  if (authError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 p-6">
        <ErrorState
          title="Could not verify your session"
          message={authError.message}
          onRetry={() => refetchUser()}
          className="w-full max-w-md"
        />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <Outlet />;
}
