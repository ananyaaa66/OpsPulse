import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, GitBranch, Info, Plus, RotateCcw, Search } from 'lucide-react';
import { useDeployments } from '../features/deployments/useDeployments';
import { useServices } from '../features/services/useServices';
import {
  ALLOWED_DEPLOYMENT_TRANSITIONS,
  DEPLOYMENT_ENVIRONMENTS,
  DEPLOYMENT_STATUSES,
} from '../features/deployments/deploymentSchemas';
import { CreateDeploymentModal } from '../features/deployments/CreateDeploymentModal';
import { TransitionDeploymentModal } from '../features/deployments/TransitionDeploymentModal';
import { DeploymentDetailsModal } from '../features/deployments/DeploymentDetailsModal';
import { useDebounce } from '../hooks/useDebounce';
import { Button } from '../components/ui/Button';
import { DataTable } from '../components/ui/DataTable';
import { Input, Select } from '../components/ui/FormField';
import { EnvironmentBadge, StatusBadge } from '../components/ui/Badges';
import { FeedbackBanner } from '../components/ui/FeedbackBanner';
import { formatDateTime } from '../lib/utils';

export function DeploymentsPage() {
  const [search, setSearch] = useState('');
  const [serviceId, setServiceId] = useState('');
  const [environment, setEnvironment] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);

  const [createOpen, setCreateOpen] = useState(false);
  const [viewingDeployment, setViewingDeployment] = useState(null);
  const [transitionTarget, setTransitionTarget] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const debouncedSearch = useDebounce(search, 250);
  const hasActiveFilters = Boolean(search || serviceId || environment || status);

  const {
    data: servicesData,
    isLoading: servicesLoading,
    error: servicesError,
    refetch: refetchServices,
  } = useServices({ limit: 50 });
  const services = servicesData?.services || [];

  const { data, isLoading, error, refetch } = useDeployments({
    q: debouncedSearch,
    serviceId,
    environment,
    status,
    page,
    limit: 10,
  });

  function clearFilters() {
    setSearch('');
    setServiceId('');
    setEnvironment('');
    setStatus('');
    setPage(1);
  }

  const columns = [
    {
      key: 'version',
      header: 'Release',
      render: (dep) => (
        <div>
          <Link
            to={`/deployments/${dep.id}`}
            className="font-mono text-sm font-semibold text-indigo-300 hover:text-indigo-200"
          >
            {dep.version}
          </Link>
          <p className="text-xs font-medium text-slate-300">
            {dep.service?.name || 'Service'}
          </p>
          {dep.releaseNotes && (
            <p className="mt-0.5 line-clamp-1 max-w-xs text-xs text-slate-400">
              {dep.releaseNotes}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'environment',
      header: 'Environment',
      render: (dep) => <EnvironmentBadge environment={dep.environment} />,
    },
    {
      key: 'status',
      header: 'Status',
      render: (dep) => (
        <div>
          <StatusBadge status={dep.status} />
          {dep.failureReason && (
            <p className="mt-1 max-w-xs text-xs text-rose-300">{dep.failureReason}</p>
          )}
          {dep.rollbackReason && (
            <p className="mt-1 max-w-xs text-xs text-amber-300">{dep.rollbackReason}</p>
          )}
        </div>
      ),
    },
    {
      key: 'timestamps',
      header: 'Lifecycle History',
      render: (dep) => (
        <div className="space-y-0.5 text-xs text-slate-400">
          <p>Planned: {formatDateTime(dep.createdAt)}</p>
          {dep.startedAt && <p>Started: {formatDateTime(dep.startedAt)}</p>}
          {dep.completedAt && <p>Completed: {formatDateTime(dep.completedAt)}</p>}
          {dep.rolledBackAt && <p>Rolled back: {formatDateTime(dep.rolledBackAt)}</p>}
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      headerClassName: 'text-right',
      cellClassName: 'text-right',
      render: (dep) => {
        const nextStates = ALLOWED_DEPLOYMENT_TRANSITIONS[dep.status] || [];
        return (
          <div className="inline-flex items-center justify-end gap-1.5">
            <button
              type="button"
              aria-label={`View ${dep.version} details`}
              onClick={() => setViewingDeployment(dep)}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
            >
              <Eye className="h-4 w-4" />
            </button>
            {nextStates.length > 0 ? (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setTransitionTarget(dep)}
              >
                <GitBranch className="h-3.5 w-3.5" />
                Advance Status
              </Button>
            ) : (
              <span className="px-2 text-xs text-slate-500">Terminal</span>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Deployments</h1>
          <p className="mt-1 text-sm text-slate-400">
            Plan release records, review deployment history, and advance lifecycle states.
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)} disabled={services.length === 0}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Plan Deployment
        </Button>
      </div>

      {/* Explicit Workflow Scope Notice */}
      <div className="flex items-start gap-3 rounded-xl border border-indigo-500/20 bg-indigo-950/20 px-4 py-3 text-xs text-slate-300">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-400" aria-hidden="true" />
        <p>
          <strong className="text-slate-100">Workflow Ledger:</strong> OpsPulse records planned deployments, release notes, and validated lifecycle transitions. It does not perform live cloud provisioning or automated CI/CD execution.
        </p>
      </div>

      <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      {servicesError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-500/30 bg-rose-950/30 px-4 py-3 text-xs text-rose-200"
        >
          <span>
            Unable to load services directory: {servicesError.message || 'Unknown error'}
          </span>
          <Button size="sm" variant="secondary" onClick={() => refetchServices()}>
            Retry Services
          </Button>
        </div>
      )}

      {/* Search & Filters */}
      <div className="grid gap-3 rounded-xl border border-slate-800 bg-slate-900/70 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500"
            aria-hidden="true"
          />
          <Input
            aria-label="Search deployments"
            placeholder="Search version or release notes..."
            className="pl-9"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </div>

        <Select
          aria-label="Filter deployments by service"
          value={serviceId}
          onChange={(e) => {
            setServiceId(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All services</option>
          {services.map((svc) => (
            <option key={svc.id} value={svc.id}>
              {svc.name}
            </option>
          ))}
        </Select>

        <Select
          aria-label="Filter deployments by environment"
          value={environment}
          onChange={(e) => {
            setEnvironment(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All environments</option>
          {DEPLOYMENT_ENVIRONMENTS.map((env) => (
            <option key={env} value={env}>
              {env}
            </option>
          ))}
        </Select>

        <div className="flex items-center gap-2">
          <Select
            aria-label="Filter deployments by status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All statuses</option>
            {DEPLOYMENT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s.replace(/_/g, ' ')}
              </option>
            ))}
          </Select>
          {hasActiveFilters && (
            <Button
              variant="ghost"
              size="sm"
              onClick={clearFilters}
              aria-label="Clear deployment filters"
              title="Clear filters"
            >
              <RotateCcw className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>

      <DataTable
        columns={columns}
        data={data?.deployments || []}
        isLoading={isLoading}
        error={error}
        onRetry={() => refetch()}
        meta={data?.meta}
        onPageChange={setPage}
        loadingLabel="Loading deployment history..."
        emptyTitle={
          hasActiveFilters
            ? 'No deployments match your filters'
            : 'No deployments recorded'
        }
        emptyDescription={
          hasActiveFilters
            ? 'Adjust or clear your search and filter selections.'
            : servicesError
              ? 'Unable to verify available services while the service directory failed to load.'
              : servicesLoading
                ? 'Loading service directory...'
                : services.length === 0
                  ? 'Register a service first before planning a deployment.'
                  : 'Plan your first deployment to track release states and history.'
        }
        emptyAction={
          hasActiveFilters ? (
            <Button size="sm" variant="secondary" onClick={clearFilters}>
              <RotateCcw className="h-4 w-4" />
              Clear filters
            </Button>
          ) : (
            services.length > 0 && (
              <Button size="sm" onClick={() => setCreateOpen(true)}>
                <Plus className="h-4 w-4" />
                Plan Deployment
              </Button>
            )
          )
        }
      />

      <CreateDeploymentModal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        onSuccess={(created) =>
          setFeedback({
            type: 'success',
            message: `Deployment ${created.version} planned (${created.status}) for ${created.service?.name || 'service'}.`,
          })
        }
      />

      <DeploymentDetailsModal
        deployment={viewingDeployment}
        onClose={() => setViewingDeployment(null)}
        onTransition={(dep) => setTransitionTarget(dep)}
      />

      <TransitionDeploymentModal
        deployment={transitionTarget}
        onClose={() => setTransitionTarget(null)}
        onSuccess={(updated) =>
          setFeedback({
            type: 'success',
            message: `Deployment ${updated.version} transitioned to ${updated.status.replace(/_/g, ' ')}.`,
          })
        }
      />
    </div>
  );
}
