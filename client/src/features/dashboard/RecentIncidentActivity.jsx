import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowRight, Clock } from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { SeverityBadge, StatusBadge } from '../../components/ui/Badges';
import { formatRelativeTime } from '../../lib/utils';

export function RecentIncidentActivity({ recentIncidentActivity = [] }) {
  return (
    <Card
      title="Recent Incident Activity"
      description="Latest timeline updates across your incidents"
      action={
        <Link
          to="/incidents"
          className="inline-flex items-center gap-1 text-xs font-medium text-indigo-400 hover:text-indigo-300"
        >
          View all <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      }
    >
      {recentIncidentActivity.length === 0 ? (
        <EmptyState
          icon={AlertTriangle}
          title="No incident activity"
          description="Chronological updates will appear here as incidents are logged and triaged."
        />
      ) : (
        <ol className="space-y-4 border-l border-slate-800 pl-4">
          {recentIncidentActivity.map((entry) => (
            <li key={entry.id} className="relative">
              <span
                aria-hidden="true"
                className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-slate-900 bg-indigo-400"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Link
                  to={`/incidents/${entry.incidentId}`}
                  className="truncate text-sm font-medium text-slate-100 hover:text-indigo-300"
                >
                  {entry.incidentTitle}
                </Link>
                <div className="flex items-center gap-1.5">
                  <SeverityBadge severity={entry.severity} />
                  {entry.status && <StatusBadge status={entry.status} />}
                </div>
              </div>
              <p className="mt-1 text-xs text-slate-300">{entry.message}</p>
              <p className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-400">
                <span>{entry.serviceName || 'Service'}</span>
                <span>•</span>
                <span>{entry.authorName || 'Engineer'}</span>
                <span>•</span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3 w-3" aria-hidden="true" />
                  {formatRelativeTime(entry.createdAt)}
                </span>
              </p>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}
