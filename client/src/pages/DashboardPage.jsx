import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, RefreshCw, Sparkles } from 'lucide-react';
import { useDashboardSummary } from '../features/dashboard/useDashboardSummary';
import { MetricsCards } from '../features/dashboard/MetricsCards';
import { ServiceStatusBreakdown } from '../features/dashboard/ServiceStatusBreakdown';
import { DeploymentSuccessChart } from '../features/dashboard/DeploymentSuccessChart';
import { SeverityBreakdownCard } from '../features/dashboard/SeverityBreakdownCard';
import { RecentDeploymentsTable } from '../features/dashboard/RecentDeploymentsTable';
import { RecentIncidentActivity } from '../features/dashboard/RecentIncidentActivity';
import { DashboardSkeleton } from '../features/dashboard/DashboardSkeleton';
import { ErrorState } from '../components/ui/ErrorState';
import { Button } from '../components/ui/Button';
import { Select } from '../components/ui/FormField';

export function DashboardPage() {
  const [windowDays, setWindowDays] = useState(30);
  const { data: summary, isLoading, isError, error, refetch, isFetching } =
    useDashboardSummary({ windowDays, recentLimit: 5 });

  const isWorkspaceEmpty =
    summary &&
    summary.services.total === 0 &&
    summary.deployments.total === 0 &&
    summary.incidents.total === 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Operational Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Live service health, deployment reliability, and incident activity across your workspace.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="w-36">
            <Select
              aria-label="Success rate time window"
              value={windowDays}
              onChange={(e) => setWindowDays(Number(e.target.value))}
            >
              <option value={7}>Last 7 days</option>
              <option value={30}>Last 30 days</option>
              <option value={90}>Last 90 days</option>
            </Select>
          </div>
          <Button
            variant="secondary"
            size="md"
            onClick={() => refetch()}
            isLoading={isFetching && !isLoading}
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Refresh
          </Button>
        </div>
      </div>

      {isLoading ? (
        <DashboardSkeleton />
      ) : isError ? (
        <ErrorState
          title="Unable to load dashboard summary"
          message={error?.message}
          onRetry={() => refetch()}
        />
      ) : (
        <>
          {isWorkspaceEmpty && (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-indigo-500/30 bg-indigo-950/20 px-5 py-4">
              <div className="flex items-start gap-3">
                <div className="mt-0.5 rounded-lg bg-indigo-500/15 p-2 text-indigo-300">
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-slate-100">
                    Your OpsPulse workspace is ready
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-300">
                    Register your first service to start tracking deployments, reliability metrics, and incident timelines.
                  </p>
                </div>
              </div>
              <Link to="/services">
                <Button size="sm">
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Register Service
                </Button>
              </Link>
            </div>
          )}

          <MetricsCards summary={summary} />

          <div className="grid gap-6 lg:grid-cols-2">
            <ServiceStatusBreakdown services={summary.services} />
            <DeploymentSuccessChart deployments={summary.deployments} />
          </div>

          <RecentDeploymentsTable recentDeployments={summary.recentDeployments} />

          <div className="grid gap-6 lg:grid-cols-2">
            <RecentIncidentActivity
              recentIncidentActivity={summary.recentIncidentActivity}
            />
            <SeverityBreakdownCard incidents={summary.incidents} />
          </div>
        </>
      )}
    </div>
  );
}
