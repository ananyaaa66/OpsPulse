import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '../../lib/utils';

export function LoadingState({
  label = 'Loading...',
  slowHint = '',
  slowAction = null,
  slowHintDelayMs = 3500,
  fullScreen = false,
  className = '',
}) {
  const [showSlowHint, setShowSlowHint] = useState(false);

  useEffect(() => {
    setShowSlowHint(false);
    if (!slowHint && !slowAction) return undefined;
    const timer = setTimeout(() => setShowSlowHint(true), slowHintDelayMs);
    return () => clearTimeout(timer);
  }, [slowHint, slowAction, slowHintDelayMs]);

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'flex flex-col items-center justify-center gap-3 px-4 text-center text-slate-400',
        fullScreen ? 'min-h-screen bg-slate-950' : 'py-12',
        className
      )}
    >
      <Loader2 className="h-7 w-7 animate-spin text-indigo-400" aria-hidden="true" />
      <span className="text-sm font-medium">{label}</span>
      {showSlowHint && (slowHint || slowAction) && (
        <div className="flex flex-col items-center gap-2">
          {slowHint && <p className="max-w-sm text-xs text-slate-500">{slowHint}</p>}
          {slowAction}
        </div>
      )}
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
