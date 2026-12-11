import { Link } from 'react-router-dom';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { Server } from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { Button } from '../../components/ui/Button';

const STATUS_ITEMS = [
  {
    key: 'operational',
    label: 'Operational',
    color: '#10b981',
    dotClass: 'bg-emerald-400',
    barClass: 'bg-emerald-500',
  },
  {
    key: 'degraded',
    label: 'Degraded',
    color: '#f59e0b',
    dotClass: 'bg-amber-400',
    barClass: 'bg-amber-500',
  },
  {
    key: 'down',
    label: 'Down',
    color: '#f43f5e',
    dotClass: 'bg-rose-400',
    barClass: 'bg-rose-500',
  },
  {
    key: 'maintenance',
    label: 'Maintenance',
    color: '#38bdf8',
    dotClass: 'bg-sky-400',
    barClass: 'bg-sky-500',
  },
];

const tooltipStyle = {
  backgroundColor: '#0f172a',
  border: '1px solid #334155',
  borderRadius: '0.5rem',
  color: '#f8fafc',
  fontSize: '12px',
};

export function ServiceStatusBreakdown({ services }) {
  const chartData = STATUS_ITEMS.map((item) => ({
    name: item.label,
    value: services[item.key] ?? 0,
    color: item.color,
  })).filter((item) => item.value > 0);

  return (
    <Card
      title="Service Status Breakdown"
      description="Live operational posture across registered services"
      action={
        <Link
          to="/services"
          className="text-xs font-medium text-indigo-400 hover:text-indigo-300"
        >
          Manage
        </Link>
      }
    >
      {services.total === 0 ? (
        <EmptyState
          icon={Server}
          title="No services registered"
          description="Register services to monitor operational status distribution."
          action={
            <Link to="/services">
              <Button size="sm">Register Service</Button>
            </Link>
          }
        />
      ) : (
        <div className="grid items-center gap-6 sm:grid-cols-2">
          <div className="relative h-52 w-full">
            <ResponsiveContainer width="100%" height={208} minWidth={100}>
              <PieChart>
                <Pie
                  data={chartData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={78}
                  paddingAngle={chartData.length > 1 ? 3 : 0}
                  strokeWidth={0}
                >
                  {chartData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-2xl font-bold tabular-nums text-white">
                {services.total}
              </span>
              <span className="text-[11px] uppercase tracking-wider text-slate-400">
                Services
              </span>
            </div>
          </div>

          <div className="space-y-3.5">
            {STATUS_ITEMS.map(({ key, label, dotClass, barClass }) => {
              const count = services[key] ?? 0;
              const pct =
                services.total > 0 ? Math.round((count / services.total) * 100) : 0;

              return (
                <div key={key} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 font-medium text-slate-200">
                      <span className={`h-2 w-2 rounded-full ${dotClass}`} />
                      {label}
                    </span>
                    <span className="tabular-nums text-slate-400">
                      <strong className="text-slate-100">{count}</strong> ({pct}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className={`h-full rounded-full transition-all ${barClass}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </Card>
  );
}
