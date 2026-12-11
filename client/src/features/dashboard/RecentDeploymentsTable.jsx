import { Link } from 'react-router-dom';
import { ArrowRight, Rocket } from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { EnvironmentBadge, StatusBadge } from '../../components/ui/Badges';
import { Button } from '../../components/ui/Button';
import { formatRelativeTime } from '../../lib/utils';

export function RecentDeploymentsTable({ recentDeployments = [] }) {
  return (
    <Card
      title="Recent Deployments"
      description="Latest rollouts across your services"
      action={
        <Link
          to="/deployments"
          className="inline-flex items-center gap-1 text-xs font-medium text-indigo-400 hover:text-indigo-300"
        >
          View all <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      }
    >
      {recentDeployments.length === 0 ? (
        <EmptyState
          icon={Rocket}
          title="No deployments yet"
          description="Trigger your first rollout from the Deployments page."
          action={
            <Link to="/deployments">
              <Button size="sm" variant="secondary">
                Go to Deployments
              </Button>
            </Link>
          }
        />
      ) : (
        <div className="-mx-5 -mb-5 overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-800 text-left text-sm">
            <thead className="bg-slate-950/60 text-[11px] uppercase tracking-wider text-slate-400">
              <tr>
                <th scope="col" className="px-5 py-2.5 font-medium">
                  Service
                </th>
                <th scope="col" className="px-4 py-2.5 font-medium">
                  Version
                </th>
                <th scope="col" className="px-4 py-2.5 font-medium">
                  Environment
                </th>
                <th scope="col" className="px-4 py-2.5 font-medium">
                  Status
                </th>
                <th scope="col" className="px-5 py-2.5 text-right font-medium">
                  Time
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {recentDeployments.map((dep) => (
                <tr
                  key={dep.id}
                  className="transition-colors hover:bg-slate-800/40"
                >
                  <td className="whitespace-nowrap px-5 py-3 font-medium text-slate-100">
                    {dep.service?.id ? (
                      <Link
                        to={`/services/${dep.service.id}`}
                        className="hover:text-indigo-300"
                      >
                        {dep.service.name}
                      </Link>
                    ) : (
                      dep.service?.name || 'Service'
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-indigo-300">
                    <Link
                      to={`/deployments/${dep.id}`}
                      className="hover:text-indigo-200"
                    >
                      {dep.version}
                    </Link>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <EnvironmentBadge environment={dep.environment} />
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <StatusBadge status={dep.status} />
                  </td>
                  <td className="whitespace-nowrap px-5 py-3 text-right text-xs text-slate-400">
                    {formatRelativeTime(dep.createdAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
