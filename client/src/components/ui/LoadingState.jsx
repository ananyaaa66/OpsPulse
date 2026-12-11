import { Loader2 } from 'lucide-react';
import { cn } from '../../lib/utils';

export function LoadingState({
  label = 'Loading...',
  fullScreen = false,
  className = '',
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'flex flex-col items-center justify-center gap-3 text-slate-400',
        fullScreen ? 'min-h-screen bg-slate-950' : 'py-12',
        className
      )}
    >
      <Loader2 className="h-7 w-7 animate-spin text-indigo-400" aria-hidden="true" />
      <span className="text-sm font-medium">{label}</span>
    </div>
  );
}

export function SkeletonBlock({ className = '' }) {
  return (
    <div
      aria-hidden="true"
      className={cn('animate-pulse rounded-lg bg-slate-800/80', className)}
    />
  );
}
