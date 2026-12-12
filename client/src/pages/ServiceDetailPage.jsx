import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ExternalLink, Pencil, Plus, Trash2 } from 'lucide-react';
import { useDeleteService, useService } from '../features/services/useServices';
import { useDeployments } from '../features/deployments/useDeployments';
import { useIncidents } from '../features/incidents/useIncidents';
import { ServiceFormModal } from '../features/services/ServiceFormModal';
import { CreateDeploymentModal } from '../features/deployments/CreateDeploymentModal';
import { CreateIncidentModal } from '../features/incidents/CreateIncidentModal';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { LoadingState } from '../components/ui/LoadingState';
import { ErrorState } from '../components/ui/ErrorState';
import { EmptyState } from '../components/ui/EmptyState';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { FeedbackBanner } from '../components/ui/FeedbackBanner';
import {
  EnvironmentBadge,
  SeverityBadge,
  StatusBadge,
} from '../components/ui/Badges';
import { formatDateTime, getErrorMessage } from '../lib/utils';

export function ServiceDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data: service, isLoading, error, refetch } = useService(id);
  const {
    data: deploymentsData,
    isLoading: deploymentsLoading,
    error: deploymentsError,
    refetch: refetchDeployments,
  } = useDeployments({ serviceId: id, limit: 5 }, { enabled: Boolean(service?.id) });
  const {
    data: incidentsData,
    isLoading: incidentsLoading,
    error: incidentsError,
    refetch: refetchIncidents,
  } = useIncidents({ serviceId: id, limit: 5 }, { enabled: Boolean(service?.id) });
  const deleteMutation = useDeleteService();

  const [editOpen, setEditOpen] = useState(false);
  const [deployOpen, setDeployOpen] = useState(false);
  const [incidentOpen, setIncidentOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteError, setDeleteError] = useState(null);
  const [feedback, setFeedback] = useState(null);

  if (isLoading) {
    return <LoadingState label="Loading service details..." />;
  }

  if (error) {
    return (
      <ErrorState
        title="Unable to load service"
        message={error.message}
        onRetry={() => refetch()}
      />
    );
  }

  const deployments = deploymentsData?.deployments || [];
  const incidents = incidentsData?.incidents || [];

  async function handleConfirmDelete() {
    setDeleteError(null);
    try {
      await deleteMutation.mutateAsync(service.id);
      navigate('/services', { replace: true });
    } catch (err) {
      setDeleteError(getErrorMessage(err, 'Unable to delete service'));
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-2">
          <Link
            to="/services"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-slate-200"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Services
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold text-white">{service.name}</h1>
            <EnvironmentBadge environment={service.environment} />
            <StatusBadge status={service.operationalStatus} />
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={() => setEditOpen(true)}>
            <Pencil className="h-3.5 w-3.5" />
            Edit
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setDeleteError(null);
              setDeleteOpen(true);
            }}
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setDeployOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            Deploy
          </Button>
          <Button size="sm" onClick={() => setIncidentOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            Report Incident
          </Button>
        </div>
      </div>

      <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      <Card title="Service Details">
        <dl className="grid gap-4 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-xs uppercase tracking-wider text-slate-400">Owner / Team</dt>
            <dd className="mt-1 font-medium text-slate-100">{service.owner}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wider text-slate-400">Repository</dt>
            <dd className="mt-1">
              {service.repositoryUrl ? (
                <a
                  href={service.repositoryUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-indigo-400 hover:text-indigo-300"
                >
                  Open repository <ExternalLink className="h-3.5 w-3.5" />
                </a>
              ) : (
                <span className="text-slate-500">Not specified</span>
              )}
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wider text-slate-400">Last Updated</dt>
            <dd className="mt-1 text-slate-300">{formatDateTime(service.updatedAt)}</dd>
          </div>
          <div className="sm:col-span-3">
            <dt className="text-xs uppercase tracking-wider text-slate-400">Description</dt>
            <dd className="mt-1 text-slate-300">
              {service.description || 'No description provided.'}
            </dd>
          </div>
        </dl>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Recent Deployments">
          {deploymentsLoading ? (
            <LoadingState label="Loading deployments..." />
          ) : deploymentsError ? (
            <ErrorState
              title="Unable to load deployments"
              message={deploymentsError.message}
              onRetry={() => refetchDeployments()}
            />
          ) : deployments.length === 0 ? (
            <EmptyState
              title="No deployments"
              description="No deployments recorded for this service yet."
            />
          ) : (
            <ul className="divide-y divide-slate-800">
              {deployments.map((dep) => (
                <li
                  key={dep.id}
                  className="flex items-center justify-between py-3 first:pt-0 last:pb-0"
                >
                  <div>
                    <Link
                      to={`/deployments/${dep.id}`}
                      className="font-mono text-sm font-medium text-indigo-300 hover:text-indigo-200"
                    >
                      {dep.version}
                    </Link>
                    <p className="text-xs text-slate-400">
                      {dep.environment} • {formatDateTime(dep.createdAt)}
                    </p>
                  </div>
                  <StatusBadge status={dep.status} />
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Recent Incidents">
          {incidentsLoading ? (
            <LoadingState label="Loading incidents..." />
          ) : incidentsError ? (
            <ErrorState
              title="Unable to load incidents"
              message={incidentsError.message}
              onRetry={() => refetchIncidents()}
            />
          ) : incidents.length === 0 ? (
            <EmptyState
              title="No incidents"
              description="This service has no reported incidents."
            />
          ) : (
            <ul className="divide-y divide-slate-800">
              {incidents.map((inc) => (
                <li
                  key={inc.id}
                  className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <Link
                      to={`/incidents/${inc.id}`}
                      className="block truncate text-sm font-medium text-slate-100 hover:text-indigo-300"
                    >
                      {inc.title}
                    </Link>
                    <p className="text-xs text-slate-400">{formatDateTime(inc.startedAt)}</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <SeverityBadge severity={inc.severity} />
                    <StatusBadge status={inc.status} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <ServiceFormModal
        isOpen={editOpen}
        onClose={() => setEditOpen(false)}
        service={service}
        onSuccess={(updated) =>
          setFeedback({
            type: 'success',
            message: `Service "${updated.name}" updated successfully.`,
          })
        }
      />
      <CreateDeploymentModal
        isOpen={deployOpen}
        onClose={() => setDeployOpen(false)}
        defaultServiceId={service.id}
        onSuccess={(created) =>
          setFeedback({
            type: 'success',
            message: `Deployment ${created.version} planned (${created.status}).`,
          })
        }
      />
      <CreateIncidentModal
        isOpen={incidentOpen}
        onClose={() => setIncidentOpen(false)}
        defaultServiceId={service.id}
        onSuccess={(created) =>
          setFeedback({
            type: 'success',
            message: `Incident "${created.title}" (${created.severity}) opened.`,
          })
        }
      />
      <ConfirmDialog
        isOpen={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleConfirmDelete}
        title={`Delete ${service.name}?`}
        description="Services with existing deployments or active incidents cannot be deleted."
        confirmLabel="Delete Service"
        isLoading={deleteMutation.isPending}
        error={deleteError}
      />
    </div>
  );
}
