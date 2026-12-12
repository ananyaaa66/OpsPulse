import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  GitBranch,
  MessageSquarePlus,
  Pencil,
} from 'lucide-react';
import {
  useAddIncidentUpdate,
  useIncident,
  useUpdateIncident,
} from '../features/incidents/useIncidents';
import {
  INCIDENT_SEVERITIES,
  addIncidentUpdateSchema,
} from '../features/incidents/incidentSchemas';
import { IncidentStatusModal } from '../features/incidents/IncidentStatusModal';
import { EditIncidentModal } from '../features/incidents/EditIncidentModal';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { LoadingState } from '../components/ui/LoadingState';
import { ErrorState } from '../components/ui/ErrorState';
import { FeedbackBanner } from '../components/ui/FeedbackBanner';
import { FormField, Select, Textarea } from '../components/ui/FormField';
import {
  EnvironmentBadge,
  SeverityBadge,
  StatusBadge,
} from '../components/ui/Badges';
import {
  formatDateTime,
  formatDurationBetween,
  getErrorMessage,
} from '../lib/utils';

export function IncidentDetailPage() {
  const { id } = useParams();
  const { data: incident, isLoading, error, refetch } = useIncident(id);
  const updateMutation = useUpdateIncident();
  const addUpdateMutation = useAddIncidentUpdate();

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [timelineError, setTimelineError] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(addIncidentUpdateSchema),
    defaultValues: { message: '' },
  });

  if (isLoading) {
    return <LoadingState label="Loading incident details and timeline..." />;
  }

  if (error) {
    return (
      <ErrorState
        title="Unable to load incident"
        message={error.message}
        onRetry={() => refetch()}
      />
    );
  }

  const latestResolutionEntry =
    incident.status === 'resolved'
      ? [...(incident.updates || [])]
          .reverse()
          .find((entry) => entry.status === 'resolved')
      : null;

  async function handleSeverityChange(nextSeverity) {
    if (!nextSeverity || nextSeverity === incident.severity) return;
    setFeedback(null);
    try {
      await updateMutation.mutateAsync({
        id: incident.id,
        data: { severity: nextSeverity },
      });
      setFeedback({
        type: 'success',
        message: `Incident severity updated to ${nextSeverity}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: getErrorMessage(err, 'Failed to change severity'),
      });
    }
  }

  async function onSubmitUpdate(values) {
    setTimelineError(null);
    setFeedback(null);
    try {
      await addUpdateMutation.mutateAsync({ id: incident.id, data: values });
      reset({ message: '' });
      setFeedback({
        type: 'success',
        message: 'Timeline update added.',
      });
    } catch (err) {
      setTimelineError(getErrorMessage(err, 'Failed to post update'));
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <Link
            to="/incidents"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-slate-200"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Incidents
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold text-white">{incident.title}</h1>
            <SeverityBadge severity={incident.severity} />
            <StatusBadge status={incident.status} />
          </div>
          <div className="flex flex-wrap items-center gap-2 text-sm text-slate-400">
            <span>Service:</span>
            {incident.serviceId ? (
              <Link
                to={`/services/${incident.serviceId}`}
                className="font-medium text-indigo-400 hover:text-indigo-300"
              >
                {incident.service?.name || incident.serviceId}
              </Link>
            ) : (
              <span className="italic text-slate-400">Deleted service</span>
            )}
            {incident.service?.environment && (
              <EnvironmentBadge environment={incident.service.environment} />
            )}
            {incident.deploymentId && (
              <>
                <span className="text-slate-600">•</span>
                <Link
                  to={`/deployments/${incident.deploymentId}`}
                  className="text-xs font-medium text-indigo-400 hover:text-indigo-300"
                >
                  Linked deployment
                </Link>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="w-28">
            <Select
              aria-label="Change incident severity"
              value={incident.severity}
              disabled={updateMutation.isPending}
              onChange={(e) => handleSeverityChange(e.target.value)}
            >
              {INCIDENT_SEVERITIES.map((sev) => (
                <option key={sev} value={sev}>
                  {sev}
                </option>
              ))}
            </Select>
          </div>
          <Button
            variant="secondary"
            size="md"
            onClick={() => setEditModalOpen(true)}
          >
            <Pencil className="h-4 w-4" />
            Edit Details
          </Button>
          <Button onClick={() => setStatusModalOpen(true)}>
            <GitBranch className="h-4 w-4" />
            Update Status
          </Button>
        </div>
      </div>

      <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      {/* Description & Resolution Details */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Card title="Incident Description">
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-200">
              {incident.description}
            </p>
          </Card>
        </div>

        <Card title="Resolution Details">
          <dl className="space-y-3 text-xs">
            <div>
              <dt className="uppercase tracking-wider text-slate-400">Started At</dt>
              <dd className="mt-1 text-sm text-slate-200">
                {formatDateTime(incident.startedAt)}
              </dd>
            </div>
            <div>
              <dt className="uppercase tracking-wider text-slate-400">Resolved At</dt>
              <dd className="mt-1 text-sm text-slate-200">
                {incident.resolvedAt
                  ? formatDateTime(incident.resolvedAt)
                  : 'Pending resolution'}
              </dd>
            </div>
            <div>
              <dt className="uppercase tracking-wider text-slate-400">
                Time to Resolution
              </dt>
              <dd className="mt-1 text-sm font-medium text-slate-100">
                {incident.resolvedAt
                  ? formatDurationBetween(incident.startedAt, incident.resolvedAt)
                  : 'In progress'}
              </dd>
            </div>
          </dl>

          {incident.status === 'resolved' && latestResolutionEntry && (
            <div className="mt-4 rounded-lg border border-emerald-500/30 bg-emerald-950/25 p-3 text-xs text-emerald-200">
              <div className="flex items-center gap-1.5 font-semibold text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Resolution Note
              </div>
              <p className="mt-1">{latestResolutionEntry.message}</p>
            </div>
          )}
        </Card>
      </div>

      {/* Chronological Timeline & Add Update Form */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Card
            title="Chronological Timeline"
            description={`Full preserved incident history (${incident.updates?.length || 0} entries)`}
          >
            <ol className="space-y-4 border-l border-slate-800 pl-4">
              {incident.updates.map((entry, idx) => (
                <li key={entry.id} className="relative">
                  <span
                    className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-slate-900 bg-indigo-400"
                    aria-hidden="true"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[11px] text-slate-500">
                        #{idx + 1}
                      </span>
                      <span className="text-xs font-medium text-slate-200">
                        {entry.author?.name || 'Engineer'}
                      </span>
                      {entry.status ? (
                        <StatusBadge status={entry.status} />
                      ) : (
                        <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-slate-400">
                          Note
                        </span>
                      )}
                    </div>
                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                      <Clock className="h-3 w-3" aria-hidden="true" />
                      {formatDateTime(entry.createdAt)}
                    </span>
                  </div>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-slate-300">
                    {entry.message}
                  </p>
                </li>
              ))}
            </ol>
          </Card>
        </div>

        <div>
          <Card title="Add Timeline Update">
            <form onSubmit={handleSubmit(onSubmitUpdate)} className="space-y-4" noValidate>
              {timelineError && (
                <div
                  role="alert"
                  className="rounded-lg border border-rose-500/30 bg-rose-950/30 px-3 py-2 text-xs text-rose-300"
                >
                  {timelineError}
                </div>
              )}

              <FormField
                label="Update Message"
                htmlFor="timeline-message"
                error={errors.message?.message}
                required
              >
                <Textarea
                  id="timeline-message"
                  rows={4}
                  placeholder="Share investigation findings, mitigation steps, or customer impact updates..."
                  hasError={Boolean(errors.message)}
                  {...register('message')}
                />
              </FormField>

              <Button type="submit" className="w-full" isLoading={isSubmitting}>
                <MessageSquarePlus className="h-4 w-4" />
                Post Update
              </Button>
            </form>
          </Card>
        </div>
      </div>

      <EditIncidentModal
        incident={incident}
        isOpen={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        onSuccess={() =>
          setFeedback({
            type: 'success',
            message: 'Incident details updated.',
          })
        }
      />

      <IncidentStatusModal
        incident={incident}
        isOpen={statusModalOpen}
        onClose={() => setStatusModalOpen(false)}
        onSuccess={(updated) =>
          setFeedback({
            type: 'success',
            message: `Incident status updated to ${updated.status}.`,
          })
        }
      />
    </div>
  );
}
