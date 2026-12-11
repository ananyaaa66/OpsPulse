import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Rocket } from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';

const tooltipStyle = {
  backgroundColor: '#0f172a',
  border: '1px solid #334155',
  borderRadius: '0.5rem',
  color: '#f8fafc',
  fontSize: '12px',
};

function formatDayLabel(isoDate) {
  if (!isoDate) return '';
  const parsed = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(parsed);
}

export function DeploymentSuccessChart({ deployments }) {
  const dailyTrend = deployments.dailyTrend || [];

  const chartData = dailyTrend.map((bucket) => ({
    dateLabel: formatDayLabel(bucket.date),
    Succeeded: bucket.succeeded || 0,
    Failed: bucket.failed || 0,
    'Rolled Back': bucket.rolledBack || 0,
  }));

  const hasTrendData = chartData.length > 0;

  // Fallback status breakdown when legacy/partial responses omit dailyTrend
  const fallbackStatusData = [
    { name: 'Succeeded', count: deployments.succeededInWindow || 0 },
    { name: 'Failed', count: deployments.failedInWindow || 0 },
    { name: 'Rolled Back', count: deployments.rolledBackInWindow || 0 },
  ];

  return (
    <Card
      title="Deployment Success Chart"
      description={`Completed deployment outcomes over the last ${deployments.windowDays} days`}
      action={
        <span className="rounded-full border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs font-medium tabular-nums text-slate-200">
          {deployments.successRate === null
            ? 'No completed runs'
            : `${deployments.successRate}% success`}
        </span>
      }
    >
      {deployments.completedInWindow === 0 ? (
        <EmptyState
          icon={Rocket}
          title="No completed deployments in window"
          description="Success rate is calculated once deployments finish (succeeded, failed, or rolled back)."
        />
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-3 rounded-lg border border-slate-800/80 bg-slate-950/60 p-3 text-center text-xs">
            <div>
              <p className="text-slate-400">Succeeded</p>
              <p className="mt-0.5 text-base font-semibold tabular-nums text-emerald-400">
                {deployments.succeededInWindow}
              </p>
            </div>
            <div>
              <p className="text-slate-400">Failed</p>
              <p className="mt-0.5 text-base font-semibold tabular-nums text-rose-400">
                {deployments.failedInWindow ?? 0}
              </p>
            </div>
            <div>
              <p className="text-slate-400">Rolled Back</p>
              <p className="mt-0.5 text-base font-semibold tabular-nums text-amber-400">
                {deployments.rolledBackInWindow ?? 0}
              </p>
            </div>
          </div>

          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height={208} minWidth={100}>
              {hasTrendData ? (
                <BarChart
                  data={chartData}
                  margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="dateLabel" stroke="#94a3b8" fontSize={11} />
                  <YAxis allowDecimals={false} stroke="#94a3b8" fontSize={11} />
                  <Tooltip contentStyle={tooltipStyle} cursor={{ fill: '#1e293b66' }} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar
                    dataKey="Succeeded"
                    stackId="outcomes"
                    fill="#10b981"
                    radius={[0, 0, 0, 0]}
                  />
                  <Bar
                    dataKey="Failed"
                    stackId="outcomes"
                    fill="#f43f5e"
                    radius={[0, 0, 0, 0]}
                  />
                  <Bar
                    dataKey="Rolled Back"
                    stackId="outcomes"
                    fill="#f59e0b"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              ) : (
                <BarChart
                  data={fallbackStatusData}
                  margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} />
                  <YAxis allowDecimals={false} stroke="#94a3b8" fontSize={11} />
                  <Tooltip contentStyle={tooltipStyle} cursor={{ fill: '#1e293b66' }} />
                  <Bar dataKey="count" fill="#10b981" radius={[6, 6, 0, 0]} />
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </Card>
  );
}
