import { Link } from 'react-router-dom';
import { ArrowUpRight, GitBranch } from 'lucide-react';
import { ModalDialog } from '../../components/ui/ModalDialog';
import { Button } from '../../components/ui/Button';
import { EnvironmentBadge, StatusBadge } from '../../components/ui/Badges';
import { ALLOWED_DEPLOYMENT_TRANSITIONS } from './deploymentSchemas';
import { DeploymentLifecycleTimeline } from './DeploymentLifecycleTimeline';
import { formatDurationBetween } from '../../lib/utils';

export function DeploymentDetailsModal({ deployment, onClose, onTransition }) {
  const canAdvance =
    deployment && (ALLOWED_DEPLOYMENT_TRANSITIONS[deployment.status] || []).length > 0;

  return (
    <ModalDialog
      isOpen={Boolean(deployment)}
      onClose={onClose}
      title={
        deployment
          ? `Deployment ${deployment.version}`
          : 'Deployment Details'
      }
      description="Recorded workflow state, release notes, and lifecycle history"
      maxWidth="max-w-xl"
    >
      {deployment && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/60 px-4 py-3">
            <div>
              <p className="text-xs text-slate-400">Service</p>
              <p className="text-sm font-semibold text-slate-100">
                {deployment.service?.name || deployment.serviceId}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <EnvironmentBadge environment={deployment.environment} />
              <StatusBadge status={deployment.status} />
            </div>
          </div>

          <div className="grid gap-4 text-sm sm:grid-cols-2">
            <div className="rounded-lg border border-slate-800 bg-slate-950/40 p-3">
              <p className="text-[11px] uppercase tracking-wider text-slate-400">
                Version
              </p>
              <p className="mt-1 font-mono font-semibold text-indigo-300">
                {deployment.version}
              </p>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-950/40 p-3">
              <p className="text-[11px] uppercase tracking-wider text-slate-400">
                Recorded Execution Duration
              </p>
              <p className="mt-1 font-medium text-slate-200">
                {formatDurationBetween(deployment.startedAt, deployment.completedAt)}
              </p>
            </div>
          </div>

          <div className="rounded-lg border border-slate-800 bg-slate-950/50 p-4">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Release Notes
            </p>
            <p className="mt-1.5 whitespace-pre-wrap text-sm text-slate-200">
              {deployment.releaseNotes || 'No release notes recorded.'}
            </p>
          </div>

          {deployment.failureReason && (
            <div className="rounded-lg border border-rose-500/30 bg-rose-950/20 p-3.5 text-xs text-rose-200">
              <p className="font-semibold uppercase tracking-wider text-rose-300">
                Failure Reason
              </p>
              <p className="mt-1">{deployment.failureReason}</p>
            </div>
          )}

          {deployment.rollbackReason && (
            <div className="rounded-lg border border-amber-500/30 bg-amber-950/20 p-3.5 text-xs text-amber-200">
              <p className="font-semibold uppercase tracking-wider text-amber-300">
                Rollback Reason
              </p>
              <p className="mt-1">{deployment.rollbackReason}</p>
            </div>
          )}

          <div>
            <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
              Lifecycle History
            </p>
            <DeploymentLifecycleTimeline deployment={deployment} />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4">
            <Link
              to={`/deployments/${deployment.id}`}
              onClick={onClose}
              className="inline-flex items-center gap-1 text-xs font-medium text-indigo-400 hover:text-indigo-300"
            >
              Open full deployment page
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>

            <div className="flex items-center gap-2">
              <Button variant="secondary" size="sm" onClick={onClose}>
                Close
              </Button>
              {canAdvance && typeof onTransition === 'function' && (
                <Button
                  size="sm"
                  onClick={() => {
                    onClose();
                    onTransition(deployment);
                  }}
                >
                  <GitBranch className="h-3.5 w-3.5" />
                  Advance Status
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </ModalDialog>
  );
}
