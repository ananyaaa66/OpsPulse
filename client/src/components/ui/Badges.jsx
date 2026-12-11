import { cn } from '../../lib/utils';

const STATUS_STYLES = {
  // Services
  operational: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
  degraded: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
  outage: 'border-rose-500/30 bg-rose-500/10 text-rose-300',
  maintenance: 'border-sky-500/30 bg-sky-500/10 text-sky-300',

  // Deployments
  pending: 'border-slate-500/30 bg-slate-500/10 text-slate-300',
  in_progress: 'border-indigo-500/30 bg-indigo-500/10 text-indigo-300',
  succeeded: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
  failed: 'border-rose-500/30 bg-rose-500/10 text-rose-300',
  rolled_back: 'border-amber-500/30 bg-amber-500/10 text-amber-300',

  // Incidents
  open: 'border-rose-500/30 bg-rose-500/10 text-rose-300',
  investigating: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
  mitigated: 'border-sky-500/30 bg-sky-500/10 text-sky-300',
  resolved: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
};

const STATUS_DOTS = {
  operational: 'bg-emerald-400',
  degraded: 'bg-amber-400',
  outage: 'bg-rose-400',
  maintenance: 'bg-sky-400',
  pending: 'bg-slate-400',
  in_progress: 'bg-indigo-400',
  succeeded: 'bg-emerald-400',
  failed: 'bg-rose-400',
  rolled_back: 'bg-amber-400',
  open: 'bg-rose-400',
  investigating: 'bg-amber-400',
  mitigated: 'bg-sky-400',
  resolved: 'bg-emerald-400',
};

const ENVIRONMENT_STYLES = {
  production: 'border-violet-500/30 bg-violet-500/10 text-violet-300',
  staging: 'border-cyan-500/30 bg-cyan-500/10 text-cyan-300',
  development: 'border-slate-600/60 bg-slate-800/80 text-slate-300',
};

const SEVERITY_STYLES = {
  SEV1: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
  SEV2: 'border-orange-500/40 bg-orange-500/15 text-orange-300',
  SEV3: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
  SEV4: 'border-sky-500/40 bg-sky-500/15 text-sky-300',
};

export function StatusBadge({ status, className = '' }) {
  const label = (status || 'unknown').replace(/_/g, ' ');
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize',
        STATUS_STYLES[status] || 'border-slate-700 bg-slate-800 text-slate-300',
        className
      )}
    >
      <span
        aria-hidden="true"
        className={cn('h-1.5 w-1.5 rounded-full', STATUS_DOTS[status] || 'bg-slate-400')}
      />
      {label}
    </span>
  );
}

export function EnvironmentBadge({ environment, className = '' }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-xs font-medium lowercase',
        ENVIRONMENT_STYLES[environment] ||
          'border-slate-700 bg-slate-800 text-slate-300',
        className
      )}
    >
      {environment}
    </span>
  );
}

export function SeverityBadge({ severity, className = '' }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-xs font-semibold',
        SEVERITY_STYLES[severity] || 'border-slate-700 bg-slate-800 text-slate-300',
        className
      )}
    >
      {severity}
    </span>
  );
}
