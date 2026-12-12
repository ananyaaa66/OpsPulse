import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, GitBranch, Info } from 'lucide-react';
import { useDeployment, useDeployments } from '../features/deployments/useDeployments';
import { ALLOWED_DEPLOYMENT_TRANSITIONS } from '../features/deployments/deploymentSchemas';
import { DeploymentLifecycleTimeline } from '../features/deployments/DeploymentLifecycleTimeline';
import { TransitionDeploymentModal } from '../features/deployments/TransitionDeploymentModal';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { LoadingState } from '../components/ui/LoadingState';
import { ErrorState } from '../components/ui/ErrorState';
import { FeedbackBanner } from '../components/ui/FeedbackBanner';
import { EnvironmentBadge, StatusBadge } from '../components/ui/Badges';
import { formatDateTime, formatDurationBetween } from '../lib/utils';

export function DeploymentDetailPage() {
  const { id } = useParams();
  const { data: deployment, isLoading, error, refetch } = useDeployment(id);
  const { data: serviceHistoryData } = useDeployments(
    { serviceId: deployment?.serviceId, limit: 6 },
    { enabled: Boolean(deployment?.serviceId) }
  );

  const [transitionOpen, setTransitionOpen] = useState(false);
  const [feedback, setFeedback] = useState(null);

  if (isLoading) {
    return <LoadingState label="Loading deployment details..." />;
  }

  if (error) {
    return (
      <ErrorState
        title="Unable to load deployment"
        message={error.message}
        onRetry={() => refetch()}
      />
    );
  }

  const allowedNext = ALLOWED_DEPLOYMENT_TRANSITIONS[deployment.status] || [];
  const serviceHistory = deployment?.serviceId
    ? serviceHistoryData?.deployments || []
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <Link
            to="/deployments"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-slate-200"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Deployments
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-mono text-2xl font-bold text-white">
              {deployment.version}
            </h1>
            <EnvironmentBadge environment={deployment.environment} />
            <StatusBadge status={deployment.status} />
          </div>
          <p className="text-sm text-slate-400">
            Service:{' '}
            {deployment.serviceId ? (
              <Link
                to={`/services/${deployment.serviceId}`}
                className="text-indigo-400 hover:text-indigo-300"
              >
                {deployment.service?.name || deployment.serviceId}
              </Link>
            ) : (
              <span className="italic text-slate-400">Deleted service</span>
            )}
          </p>
        </div>

        {allowedNext.length > 0 && (
          <Button onClick={() => setTransitionOpen(true)}>
            <GitBranch className="h-4 w-4" />
            Advance Status
          </Button>
        )}
      </div>

      <div className="flex items-start gap-3 rounded-xl border border-slate-800 bg-slate-900/70 px-4 py-3 text-xs text-slate-300">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-400" aria-hidden="true" />
        <p>
          OpsPulse records deployment workflow states and audit timestamps. Transitioning status updates the deployment ledger without executing external cloud provisioning.
        </p>
      </div>

      <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      <Card title="Deployment Details">
        <dl className="grid gap-4 text-sm sm:grid-cols-4">
          <div>
            <dt className="text-xs uppercase tracking-wider text-slate-400">Planned</dt>
            <dd className="mt-1 text-slate-200">{formatDateTime(deployment.createdAt)}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wider text-slate-400">Started</dt>
            <dd className="mt-1 text-slate-200">{formatDateTime(deployment.startedAt)}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wider text-slate-400">Completed</dt>
            <dd className="mt-1 text-slate-200">
              {formatDateTime(deployment.completedAt)}
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wider text-slate-400">Duration</dt>
            <dd className="mt-1 text-slate-200">
              {formatDurationBetween(deployment.startedAt, deployment.completedAt)}
            </dd>
          </div>
          <div className="sm:col-span-4">
            <dt className="text-xs uppercase tracking-wider text-slate-400">
              Release Notes
            </dt>
            <dd className="mt-1 whitespace-pre-wrap text-slate-200">
              {deployment.releaseNotes || 'No release notes recorded.'}
            </dd>
          </div>
        </dl>

        {deployment.failureReason && (
          <div className="mt-4 rounded-lg border border-rose-500/30 bg-rose-950/20 p-3 text-xs text-rose-200">
            <strong className="uppercase tracking-wider text-rose-300">
              Failure Reason:
            </strong>{' '}
            {deployment.failureReason}
          </div>
        )}

        {deployment.rollbackReason && (
          <div className="mt-4 rounded-lg border border-amber-500/30 bg-amber-950/20 p-3 text-xs text-amber-200">
            <strong className="uppercase tracking-wider text-amber-300">
              Rollback Reason:
            </strong>{' '}
            {deployment.rollbackReason}
          </div>
        )}
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card
          title="Deployment Lifecycle History"
          description="Chronological transition record for this deployment"
        >
          <DeploymentLifecycleTimeline deployment={deployment} />
        </Card>

        <Card
          title="Service Deployment History"
          description={`Recent recorded deployments for ${deployment.service?.name || 'this service'}`}
        >
          <ul className="divide-y divide-slate-800">
            {serviceHistory.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  <Link
                    to={`/deployments/${item.id}`}
                    className="font-mono text-sm font-medium text-indigo-300 hover:text-indigo-200"
                  >
                    {item.version}
                    {item.id === deployment.id && (
                      <span className="ml-2 font-sans text-[11px] text-slate-400">
                        (current)
                      </span>
                    )}
                  </Link>
                  <p className="text-xs text-slate-400">
                    {item.environment} • {formatDateTime(item.createdAt)}
                  </p>
                </div>
                <StatusBadge status={item.status} />
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <TransitionDeploymentModal
        deployment={transitionOpen ? deployment : null}
        onClose={() => setTransitionOpen(false)}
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
