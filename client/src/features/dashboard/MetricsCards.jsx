import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Rocket,
  Server,
} from 'lucide-react';
import { cn } from '../../lib/utils';

export function MetricsCards({ summary }) {
  const { services, incidents, deployments } = summary;

  const serviceStatusSummary =
    services.total === 0
      ? 'No services registered yet'
      : `${services.operational} operational • ${services.degraded} degraded • ${services.down} down`;

  const incidentStatusSummary =
    incidents.total === 0
      ? 'No incidents reported'
      : `${incidents.activeBySeverity.SEV1} SEV1 • ${incidents.activeBySeverity.SEV2} SEV2 • ${incidents.resolved} resolved`;

  const deploymentStatusSummary =
    deployments.total === 0
      ? 'No deployments recorded'
      : `${deployments.byStatus.in_progress} in progress • ${deployments.byStatus.pending} pending`;

  const successRateSummary =
    deployments.completedInWindow === 0
      ? 'No completed attempts in window'
      : `${deployments.succeededInWindow} succeeded / ${deployments.completedInWindow} completed`;

  const cards = [
    {
      label: 'Registered Services',
      value: services.total,
      subtext: serviceStatusSummary,
      icon: Server,
      to: '/services',
      linkLabel: 'Manage services',
      accentClass: 'border-t-indigo-500/70',
      iconClass: 'text-indigo-400 bg-indigo-500/10 ring-1 ring-indigo-500/20',
      badge:
        services.down > 0
          ? { text: `${services.down} down`, cls: 'bg-rose-500/15 text-rose-300' }
          : services.degraded > 0
            ? { text: `${services.degraded} degraded`, cls: 'bg-amber-500/15 text-amber-300' }
            : services.total > 0
              ? { text: 'Healthy', cls: 'bg-emerald-500/15 text-emerald-300' }
              : null,
    },
    {
      label: 'Active Incidents',
      value: incidents.active,
      subtext: incidentStatusSummary,
      icon: AlertTriangle,
      to: '/incidents',
      linkLabel: 'Triage incidents',
      accentClass:
        incidents.active > 0 ? 'border-t-rose-500/70' : 'border-t-emerald-500/70',
      iconClass:
        incidents.active > 0
          ? 'text-rose-400 bg-rose-500/10 ring-1 ring-rose-500/20'
          : 'text-emerald-400 bg-emerald-500/10 ring-1 ring-emerald-500/20',
      badge:
        incidents.activeBySeverity.SEV1 > 0
          ? {
              text: `${incidents.activeBySeverity.SEV1} SEV1`,
              cls: 'bg-rose-500/15 text-rose-300',
            }
          : incidents.active === 0 && incidents.total > 0
            ? { text: 'All clear', cls: 'bg-emerald-500/15 text-emerald-300' }
            : null,
    },
    {
      label: 'Total Deployments',
      value: deployments.total,
      subtext: deploymentStatusSummary,
      icon: Rocket,
      to: '/deployments',
      linkLabel: 'View deployments',
      accentClass: 'border-t-sky-500/70',
      iconClass: 'text-sky-400 bg-sky-500/10 ring-1 ring-sky-500/20',
      badge:
        deployments.byStatus.in_progress > 0
          ? {
              text: `${deployments.byStatus.in_progress} active`,
              cls: 'bg-indigo-500/15 text-indigo-300',
            }
          : null,
    },
    {
      label: `Success Rate (${deployments.windowDays}d)`,
      value: deployments.successRate === null ? 'N/A' : `${deployments.successRate}%`,
      subtext: successRateSummary,
      icon: CheckCircle2,
      to: '/deployments',
      linkLabel: 'Inspect outcomes',
      accentClass: 'border-t-emerald-500/70',
      iconClass: 'text-emerald-400 bg-emerald-500/10 ring-1 ring-emerald-500/20',
      badge:
        deployments.unsuccessfulInWindow > 0
          ? {
              text: `${deployments.unsuccessfulInWindow} failed/rolled back`,
              cls: 'bg-amber-500/15 text-amber-300',
            }
          : null,
    },
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map(
        ({
          label,
          value,
          subtext,
          icon: Icon,
          to,
          linkLabel,
          accentClass,
          iconClass,
          badge,
        }) => (
          <div
            key={label}
            className={cn(
              'flex flex-col justify-between rounded-xl border border-slate-800/90 border-t-2 bg-slate-900/90 p-5 shadow-sm transition-colors hover:border-slate-700',
              accentClass
            )}
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                    {label}
                  </p>
                  <div className="flex items-baseline gap-2.5">
                    <p className="text-3xl font-bold tracking-tight tabular-nums text-white">
                      {value}
                    </p>
                    {badge && (
                      <span
                        className={cn(
                          'rounded-full px-2 py-0.5 text-[11px] font-medium',
                          badge.cls
                        )}
                      >
                        {badge.text}
                      </span>
                    )}
                  </div>
                </div>
                <div className={cn('rounded-lg p-2.5', iconClass)}>
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
              </div>
              <p className="mt-3 text-xs text-slate-400">{subtext}</p>
            </div>

            <div className="mt-4 border-t border-slate-800/70 pt-3">
              <Link
                to={to}
                className="inline-flex items-center gap-1 text-xs font-medium text-indigo-400 transition-colors hover:text-indigo-300"
              >
                {linkLabel}
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        )
      )}
    </div>
  );
}
