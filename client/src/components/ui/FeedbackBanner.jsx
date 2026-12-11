import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import { cn } from '../../lib/utils';

export function FeedbackBanner({ feedback, onDismiss }) {
  if (!feedback || !feedback.message) return null;

  const isError = feedback.type === 'error';
  const Icon = isError ? AlertCircle : CheckCircle2;

  return (
    <div
      role={isError ? 'alert' : 'status'}
      className={cn(
        'flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm',
        isError
          ? 'border-rose-500/30 bg-rose-950/30 text-rose-200'
          : 'border-emerald-500/30 bg-emerald-950/30 text-emerald-200'
      )}
    >
      <div className="flex items-center gap-2.5">
        <Icon
          className={cn(
            'h-4 w-4 shrink-0',
            isError ? 'text-rose-400' : 'text-emerald-400'
          )}
          aria-hidden="true"
        />
        <span>{feedback.message}</span>
      </div>
      {typeof onDismiss === 'function' && (
        <button
          type="button"
          aria-label="Dismiss notification"
          onClick={onDismiss}
          className="rounded-md p-1 text-current/70 transition-colors hover:bg-white/10 hover:text-current"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
