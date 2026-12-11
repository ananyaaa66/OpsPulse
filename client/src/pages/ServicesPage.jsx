import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ExternalLink,
  Eye,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import { useDeleteService, useServices } from '../features/services/useServices';
import {
  SERVICE_ENVIRONMENTS,
  SERVICE_OPERATIONAL_STATUSES,
} from '../features/services/serviceSchemas';
import { ServiceFormModal } from '../features/services/ServiceFormModal';
import { ServiceDetailsModal } from '../features/services/ServiceDetailsModal';
import { useDebounce } from '../hooks/useDebounce';
import { Button } from '../components/ui/Button';
import { DataTable } from '../components/ui/DataTable';
import { Input, Select } from '../components/ui/FormField';
import { EnvironmentBadge, StatusBadge } from '../components/ui/Badges';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { FeedbackBanner } from '../components/ui/FeedbackBanner';
import { formatRelativeTime, getErrorMessage } from '../lib/utils';

export function ServicesPage() {
  const [search, setSearch] = useState('');
  const [environment, setEnvironment] = useState('');
  const [operationalStatus, setOperationalStatus] = useState('');
  const [sortOption, setSortOption] = useState('createdAt:desc');
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editingService, setEditingService] = useState(null);
  const [viewingService, setViewingService] = useState(null);
  const [deletingService, setDeletingService] = useState(null);
  const [deleteError, setDeleteError] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const debouncedSearch = useDebounce(search, 250);
  const [sortBy, sortOrder] = sortOption.split(':');

  const hasActiveFilters = Boolean(search || environment || operationalStatus);

  const { data, isLoading, error, refetch } = useServices({
    q: debouncedSearch,
    environment,
    operationalStatus,
    sortBy,
    sortOrder,
    page,
    limit: 10,
  });

  const deleteMutation = useDeleteService();
  const services = data?.services || [];

  function openCreate() {
    setEditingService(null);
    setFormOpen(true);
  }

  function openEdit(service) {
    setEditingService(service);
    setFormOpen(true);
  }

  function openDelete(service) {
    setDeleteError(null);
    setDeletingService(service);
  }

  function clearFilters() {
    setSearch('');
    setEnvironment('');
    setOperationalStatus('');
    setPage(1);
  }

  function handleFormSuccess(savedService, mode) {
    setFeedback({
      type: 'success',
      message: `Service "${savedService.name}" ${mode} successfully.`,
    });
  }

  async function handleConfirmDelete() {
    if (!deletingService) return;
    setDeleteError(null);
    const serviceName = deletingService.name;

    try {
      await deleteMutation.mutateAsync(deletingService.id);
      setDeletingService(null);
      if (services.length === 1 && page > 1) {
        setPage((prev) => Math.max(1, prev - 1));
      }
      setFeedback({
        type: 'success',
        message: `Service "${serviceName}" deleted successfully.`,
      });
    } catch (err) {
      const message = getErrorMessage(err, 'Unable to delete service');
      setDeleteError(message);
      setFeedback({ type: 'error', message });
    }
  }

  const columns = [
    {
      key: 'name',
      header: 'Service',
      render: (svc) => (
        <div>
          <Link
            to={`/services/${svc.id}`}
            className="font-semibold text-slate-100 hover:text-indigo-300"
          >
            {svc.name}
          </Link>
          {svc.description && (
            <p className="mt-0.5 line-clamp-1 max-w-xs text-xs text-slate-400">
              {svc.description}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'environment',
      header: 'Environment',
      render: (svc) => <EnvironmentBadge environment={svc.environment} />,
    },
    {
      key: 'operationalStatus',
      header: 'Status',
      render: (svc) => <StatusBadge status={svc.operationalStatus} />,
    },
    {
      key: 'owner',
      header: 'Owner',
      render: (svc) => <span className="text-slate-300">{svc.owner}</span>,
    },
    {
      key: 'updatedAt',
      header: 'Updated',
      render: (svc) => (
        <span className="whitespace-nowrap text-xs text-slate-400">
          {formatRelativeTime(svc.updatedAt)}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      headerClassName: 'text-right',
      cellClassName: 'text-right',
      render: (svc) => (
        <div className="inline-flex items-center justify-end gap-1">
          <button
            type="button"
            aria-label={`View ${svc.name} details`}
            onClick={() => setViewingService(svc)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
          >
            <Eye className="h-4 w-4" />
          </button>
          {svc.repositoryUrl && (
            <a
              href={svc.repositoryUrl}
              target="_blank"
              rel="noreferrer"
              aria-label={`Open ${svc.name} repository`}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
            >
              <ExternalLink className="h-4 w-4" />
            </a>
          )}
          <button
            type="button"
            aria-label={`Edit ${svc.name}`}
            onClick={() => openEdit(svc)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
          >
            <Pencil className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label={`Delete ${svc.name}`}
            onClick={() => openDelete(svc)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/10 hover:text-rose-400"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Services</h1>
          <p className="mt-1 text-sm text-slate-400">
            Manage registered software services, ownership, and operational health.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add Service
        </Button>
      </div>

      <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      {/* Search, Filters & Sort */}
      <div className="grid gap-3 rounded-xl border border-slate-800 bg-slate-900/70 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500"
            aria-hidden="true"
          />
          <Input
            aria-label="Search services"
            placeholder="Search by name, owner, or description..."
            className="pl-9"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </div>

        <Select
          aria-label="Filter by environment"
          value={environment}
          onChange={(e) => {
            setEnvironment(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All environments</option>
          {SERVICE_ENVIRONMENTS.map((env) => (
            <option key={env} value={env}>
              {env}
            </option>
          ))}
        </Select>

        <Select
          aria-label="Filter by operational status"
          value={operationalStatus}
          onChange={(e) => {
            setOperationalStatus(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All statuses</option>
          {SERVICE_OPERATIONAL_STATUSES.map((status) => (
            <option key={status} value={status}>
              {status}
            </option>
          ))}
        </Select>

        <div className="flex items-center gap-2">
          <Select
            aria-label="Sort services"
            value={sortOption}
            onChange={(e) => {
              setSortOption(e.target.value);
              setPage(1);
            }}
          >
            <option value="createdAt:desc">Newest first</option>
            <option value="name:asc">Name (A–Z)</option>
            <option value="updatedAt:desc">Recently updated</option>
          </Select>
          {hasActiveFilters && (
            <Button
              variant="ghost"
              size="sm"
              onClick={clearFilters}
              aria-label="Clear filters"
              title="Clear filters"
            >
              <RotateCcw className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>

      <DataTable
        columns={columns}
        data={services}
        isLoading={isLoading}
        error={error}
        onRetry={() => refetch()}
        meta={data?.meta}
        onPageChange={setPage}
        loadingLabel="Loading services..."
        emptyTitle={
          hasActiveFilters ? 'No services match your filters' : 'No services registered'
        }
        emptyDescription={
          hasActiveFilters
            ? 'Try adjusting or clearing your search query and filters.'
            : 'Add your first service to start tracking deployments and incidents.'
        }
        emptyAction={
          hasActiveFilters ? (
            <Button size="sm" variant="secondary" onClick={clearFilters}>
              <RotateCcw className="h-4 w-4" />
              Clear filters
            </Button>
          ) : (
            <Button size="sm" onClick={openCreate}>
              <Plus className="h-4 w-4" />
              Add Service
            </Button>
          )
        }
      />

      <ServiceFormModal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        service={editingService}
        onSuccess={handleFormSuccess}
      />

      <ServiceDetailsModal
        service={viewingService}
        onClose={() => setViewingService(null)}
        onEdit={(svc) => openEdit(svc)}
      />

      <ConfirmDialog
        isOpen={Boolean(deletingService)}
        onClose={() => setDeletingService(null)}
        onConfirm={handleConfirmDelete}
        title={`Delete ${deletingService?.name || 'service'}?`}
        description="Services with existing deployments or active incidents cannot be deleted."
        confirmLabel="Delete Service"
        isLoading={deleteMutation.isPending}
        error={deleteError}
      />
    </div>
  );
}
