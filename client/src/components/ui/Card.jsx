import { cn } from '../../lib/utils';

export function Card({ title, description, action, className = '', children }) {
  return (
    <section
      className={cn(
        'rounded-xl border border-slate-800 bg-slate-900/90 shadow-sm',
        className
      )}
    >
      {(title || description || action) && (
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 px-5 py-4">
          <div>
            {title && (
              <h2 className="text-base font-semibold text-slate-100">{title}</h2>
            )}
            {description && (
              <p className="mt-0.5 text-xs text-slate-400">{description}</p>
            )}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      )}
      <div className="p-5">{children}</div>
    </section>
  );
}
