import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, GitBranch, Plus, RotateCcw, Search } from 'lucide-react';
import { useIncidents } from '../features/incidents/useIncidents';
import { useServices } from '../features/services/useServices';
import {
  INCIDENT_SEVERITIES,
  INCIDENT_STATUSES,
} from '../features/incidents/incidentSchemas';
import { CreateIncidentModal } from '../features/incidents/CreateIncidentModal';
import { IncidentStatusModal } from '../features/incidents/IncidentStatusModal';
import { useDebounce } from '../hooks/useDebounce';
import { Button } from '../components/ui/Button';
import { DataTable } from '../components/ui/DataTable';
import { Input, Select } from '../components/ui/FormField';
import { FeedbackBanner } from '../components/ui/FeedbackBanner';
import {
  EnvironmentBadge,
  SeverityBadge,
  StatusBadge,
} from '../components/ui/Badges';
import { formatDateTime } from '../lib/utils';

export function IncidentsPage() {
  const [search, setSearch] = useState('');
  const [serviceId, setServiceId] = useState('');
  const [severity, setSeverity] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);

  const [createOpen, setCreateOpen] = useState(false);
  const [statusTarget, setStatusTarget] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const debouncedSearch = useDebounce(search, 250);
  const hasActiveFilters = Boolean(search || serviceId || severity || status);

  const {
    data: servicesData,
    isLoading: servicesLoading,
    error: servicesError,
    refetch: refetchServices,
  } = useServices({ limit: 50 });
  const services = servicesData?.services || [];

  const { data, isLoading, error, refetch } = useIncidents({
    q: debouncedSearch,
    serviceId,
    severity,
    status,
    page,
    limit: 10,
  });

  function clearFilters() {
    setSearch('');
    setServiceId('');
    setSeverity('');
    setStatus('');
    setPage(1);
  }

  const columns = [
    {
      key: 'title',
      header: 'Incident',
      render: (inc) => (
        <div>
          <Link
            to={`/incidents/${inc.id}`}
            className="font-semibold text-slate-100 hover:text-indigo-300"
          >
            {inc.title}
          </Link>
          {inc.description && (
            <p className="mt-0.5 line-clamp-1 max-w-xs text-xs text-slate-400">
              {inc.description}
            </p>
          )}
          <p className="mt-0.5 text-[11px] text-slate-500">
            {inc.updates?.length || 0} timeline entries
          </p>
        </div>
      ),
    },
    {
      key: 'service',
      header: 'Service',
      render: (inc) => (
        <div className="flex flex-wrap items-center gap-2">
          {inc.serviceId ? (
            <Link
              to={`/services/${inc.serviceId}`}
              className="text-xs font-medium text-slate-200 hover:text-indigo-300"
            >
              {inc.service?.name || 'Service'}
            </Link>
          ) : (
            <span className="text-xs italic text-slate-400">Deleted service</span>
          )}
          {inc.service?.environment && (
            <EnvironmentBadge environment={inc.service.environment} />
          )}
        </div>
      ),
    },
    {
      key: 'severity',
      header: 'Severity',
      render: (inc) => <SeverityBadge severity={inc.severity} />,
    },
    {
      key: 'status',
      header: 'Status',
      render: (inc) => <StatusBadge status={inc.status} />,
    },
    {
      key: 'startedAt',
      header: 'Timeline',
      render: (inc) => (
        <div className="space-y-0.5 text-xs text-slate-400">
          <p>Started: {formatDateTime(inc.startedAt)}</p>
          {inc.resolvedAt && <p>Resolved: {formatDateTime(inc.resolvedAt)}</p>}
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      headerClassName: 'text-right',
      cellClassName: 'text-right',
      render: (inc) => (
        <div className="inline-flex items-center justify-end gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setStatusTarget(inc)}
            aria-label={`Transition status for ${inc.title}`}
          >
            <GitBranch className="h-3.5 w-3.5" />
            Status
          </Button>
          <Link
            to={`/incidents/${inc.id}`}
            className="inline-flex items-center gap-1 text-xs font-medium text-indigo-400 hover:text-indigo-300"
          >
            Details
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Incidents</h1>
          <p className="mt-1 text-sm text-slate-400">
            Track production incidents, severity levels, transitions, and chronological response updates.
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)} disabled={services.length === 0}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Report Incident
        </Button>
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
            aria-label="Search incidents"
            placeholder="Search title or description..."
            className="pl-9"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </div>

        <Select
          aria-label="Filter incidents by service"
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
          aria-label="Filter incidents by severity"
          value={severity}
          onChange={(e) => {
            setSeverity(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All severities</option>
          {INCIDENT_SEVERITIES.map((sev) => (
            <option key={sev} value={sev}>
              {sev}
            </option>
          ))}
        </Select>

        <div className="flex items-center gap-2">
          <Select
            aria-label="Filter incidents by status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All statuses</option>
            {INCIDENT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </Select>
          {hasActiveFilters && (
            <Button
              variant="ghost"
              size="sm"
              onClick={clearFilters}
              aria-label="Clear incident filters"
              title="Clear filters"
            >
              <RotateCcw className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>

      <DataTable
        columns={columns}
        data={data?.incidents || []}
        isLoading={isLoading}
        error={error}
        onRetry={() => refetch()}
        meta={data?.meta}
        onPageChange={setPage}
        loadingLabel="Loading incidents..."
        emptyTitle={
          hasActiveFilters
            ? 'No incidents match your filters'
            : 'No incidents logged'
        }
        emptyDescription={
          hasActiveFilters
            ? 'Try adjusting or clearing your search and filters.'
            : servicesError
              ? 'Unable to verify available services while the service directory failed to load.'
              : servicesLoading
                ? 'Loading service directory...'
                : services.length === 0
                  ? 'Register a service first to report incidents against it.'
                  : 'No incidents have been reported yet.'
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
                Report Incident
              </Button>
            )
          )
        }
      />

      <CreateIncidentModal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        onSuccess={(created) =>
          setFeedback({
            type: 'success',
            message: `Incident "${created.title}" (${created.severity}) opened.`,
          })
        }
      />

      <IncidentStatusModal
        incident={statusTarget}
        isOpen={Boolean(statusTarget)}
        onClose={() => setStatusTarget(null)}
        onSuccess={(updated) =>
          setFeedback({
            type: 'success',
            message: `Incident "${updated.title}" transitioned to ${updated.status}.`,
          })
        }
      />
    </div>
  );
}
