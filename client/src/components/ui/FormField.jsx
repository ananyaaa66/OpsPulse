import { forwardRef } from 'react';
import { cn } from '../../lib/utils';

const baseControlClasses =
  'w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 transition-colors focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 disabled:cursor-not-allowed disabled:opacity-60';

export const Input = forwardRef(function Input({ className = '', hasError, ...props }, ref) {
  return (
    <input
      ref={ref}
      className={cn(
        baseControlClasses,
        hasError && 'border-rose-500 focus:border-rose-500 focus:ring-rose-500/30',
        className
      )}
      {...props}
    />
  );
});

export const Select = forwardRef(function Select(
  { className = '', hasError, children, ...props },
  ref
) {
  return (
    <select
      ref={ref}
      className={cn(
        baseControlClasses,
        hasError && 'border-rose-500 focus:border-rose-500 focus:ring-rose-500/30',
        className
      )}
      {...props}
    >
      {children}
    </select>
  );
});

export const Textarea = forwardRef(function Textarea(
  { className = '', hasError, rows = 3, ...props },
  ref
) {
  return (
    <textarea
      ref={ref}
      rows={rows}
      className={cn(
        baseControlClasses,
        hasError && 'border-rose-500 focus:border-rose-500 focus:ring-rose-500/30',
        className
      )}
      {...props}
    />
  );
});

export function FormField({
  label,
  htmlFor,
  error,
  hint,
  required = false,
  className = '',
  children,
}) {
  return (
    <div className={cn('space-y-1.5', className)}>
      {label && (
        <label
          htmlFor={htmlFor}
          className="block text-xs font-medium uppercase tracking-wider text-slate-300"
        >
          {label}
          {required && <span className="ml-1 text-rose-400">*</span>}
        </label>
      )}
      {children}
      {hint && !error && <p className="text-xs text-slate-400">{hint}</p>}
      {error && (
        <p role="alert" className="text-xs text-rose-400">
          {error}
        </p>
      )}
    </div>
  );
}
