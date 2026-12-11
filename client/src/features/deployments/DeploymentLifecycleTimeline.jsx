import { Clock } from 'lucide-react';
import { StatusBadge } from '../../components/ui/Badges';
import { formatDateTime } from '../../lib/utils';

export function buildDeploymentHistoryEvents(deployment) {
  if (!deployment) return [];

  const events = [
    {
      key: 'planned',
      label: 'Deployment Planned',
      status: 'pending',
      timestamp: deployment.createdAt,
      detail: `Recorded ${deployment.version} for ${deployment.environment}.`,
    },
  ];

  if (deployment.startedAt) {
    events.push({
      key: 'started',
      label: 'Execution Marked In Progress',
      status: 'in_progress',
      timestamp: deployment.startedAt,
      detail: 'Rollout lifecycle entered active progress.',
    });
  }

  if (deployment.completedAt) {
    const isFailure =
      deployment.status === 'failed' || Boolean(deployment.failureReason);
    events.push({
      key: 'completed',
      label: isFailure ? 'Deployment Marked Failed' : 'Deployment Succeeded',
      status: isFailure ? 'failed' : 'succeeded',
      timestamp: deployment.completedAt,
      detail: isFailure
        ? deployment.failureReason || 'Deployment failed during rollout.'
        : 'Deployment lifecycle completed successfully.',
    });
  }

  if (deployment.rolledBackAt) {
    events.push({
      key: 'rolled_back',
      label: 'Deployment Rolled Back',
      status: 'rolled_back',
      timestamp: deployment.rolledBackAt,
      detail: deployment.rollbackReason || 'Deployment rolled back.',
    });
  }

  return events;
}

export function DeploymentLifecycleTimeline({ deployment }) {
  const events = buildDeploymentHistoryEvents(deployment);

  return (
    <ol className="space-y-4 border-l border-slate-800 pl-4">
      {events.map((event) => (
        <li key={event.key} className="relative">
          <span
            aria-hidden="true"
            className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-slate-900 bg-indigo-400"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-100">
                {event.label}
              </span>
              <StatusBadge status={event.status} />
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
              <Clock className="h-3 w-3" aria-hidden="true" />
              {formatDateTime(event.timestamp)}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-300">{event.detail}</p>
        </li>
      ))}
    </ol>
  );
}
