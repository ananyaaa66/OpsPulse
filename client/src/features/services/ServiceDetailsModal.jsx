import { Link } from 'react-router-dom';
import { ArrowUpRight, ExternalLink, Pencil } from 'lucide-react';
import { ModalDialog } from '../../components/ui/ModalDialog';
import { Button } from '../../components/ui/Button';
import { EnvironmentBadge, StatusBadge } from '../../components/ui/Badges';
import { formatDateTime } from '../../lib/utils';

export function ServiceDetailsModal({ service, onClose, onEdit }) {
  return (
    <ModalDialog
      isOpen={Boolean(service)}
      onClose={onClose}
      title={service?.name || 'Service Details'}
      description="Service configuration, ownership, and operational posture"
      maxWidth="max-w-xl"
    >
      {service && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2.5">
            <EnvironmentBadge environment={service.environment} />
            <StatusBadge status={service.operationalStatus} />
          </div>

          <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-4">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Description
            </p>
            <p className="mt-1.5 text-sm text-slate-200">
              {service.description || 'No description provided.'}
            </p>
          </div>

          <dl className="grid gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs uppercase tracking-wider text-slate-400">
                Owner / Team
              </dt>
              <dd className="mt-1 font-medium text-slate-100">{service.owner}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider text-slate-400">
                Repository
              </dt>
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
                  <span className="text-slate-500">Not configured</span>
                )}
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider text-slate-400">
                Created
              </dt>
              <dd className="mt-1 text-xs text-slate-300">
                {formatDateTime(service.createdAt)}
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider text-slate-400">
                Last Updated
              </dt>
              <dd className="mt-1 text-xs text-slate-300">
                {formatDateTime(service.updatedAt)}
              </dd>
            </div>
          </dl>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4">
            <Link
              to={`/services/${service.id}`}
              onClick={onClose}
              className="inline-flex items-center gap-1 text-xs font-medium text-indigo-400 hover:text-indigo-300"
            >
              View deployments & incidents
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>

            <div className="flex items-center gap-2">
              <Button variant="secondary" size="sm" onClick={onClose}>
                Close
              </Button>
              {typeof onEdit === 'function' && (
                <Button
                  size="sm"
                  onClick={() => {
                    onClose();
                    onEdit(service);
                  }}
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit Service
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </ModalDialog>
  );
}
