import { SkeletonBlock } from '../../components/ui/LoadingState';

export function DashboardSkeleton() {
  return (
    <div role="status" aria-live="polite" className="space-y-6">
      <span className="sr-only">Aggregating operational metrics...</span>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((idx) => (
          <div
            key={idx}
            className="rounded-xl border border-slate-800 bg-slate-900/90 p-5 space-y-3"
          >
            <SkeletonBlock className="h-3.5 w-28" />
            <SkeletonBlock className="h-8 w-20" />
            <SkeletonBlock className="h-3 w-full" />
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-5 space-y-4">
          <SkeletonBlock className="h-4 w-48" />
          <SkeletonBlock className="h-56 w-full" />
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-5 space-y-4">
          <SkeletonBlock className="h-4 w-48" />
          <SkeletonBlock className="h-56 w-full" />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-5 space-y-4">
          <SkeletonBlock className="h-4 w-44" />
          <SkeletonBlock className="h-48 w-full" />
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-5 space-y-4">
          <SkeletonBlock className="h-4 w-44" />
          <SkeletonBlock className="h-48 w-full" />
        </div>
      </div>
    </div>
  );
}
