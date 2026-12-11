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
import { Card } from '../../components/ui/Card';

const tooltipStyle = {
  backgroundColor: '#0f172a',
  border: '1px solid #334155',
  borderRadius: '0.5rem',
  color: '#f8fafc',
  fontSize: '12px',
};

export function SeverityBreakdownCard({ incidents }) {
  const severityData = ['SEV1', 'SEV2', 'SEV3', 'SEV4'].map((sev) => ({
    severity: sev,
    Active: incidents.activeBySeverity?.[sev] ?? 0,
    Total: incidents.bySeverity?.[sev] ?? 0,
  }));

  return (
    <Card
      title="Incidents by Severity"
      description="Active versus historical volume across SEV1–SEV4"
      action={
        <span className="rounded-full border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs font-medium tabular-nums text-slate-300">
          {incidents.active} active
        </span>
      }
    >
      <div className="h-56 w-full">
        <ResponsiveContainer width="100%" height={224} minWidth={100}>
          <BarChart
            data={severityData}
            margin={{ top: 8, right: 16, left: -12, bottom: 0 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
            <XAxis dataKey="severity" stroke="#94a3b8" fontSize={12} />
            <YAxis allowDecimals={false} stroke="#94a3b8" fontSize={12} />
            <Tooltip contentStyle={tooltipStyle} cursor={{ fill: '#1e293b66' }} />
            <Legend wrapperStyle={{ fontSize: '12px' }} />
            <Bar dataKey="Active" fill="#f43f5e" radius={[6, 6, 0, 0]} />
            <Bar dataKey="Total" fill="#6366f1" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}
