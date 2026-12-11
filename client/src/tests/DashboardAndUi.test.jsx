import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { DataTable } from '../components/ui/DataTable';
import { DashboardPage } from '../pages/DashboardPage';
import App from '../App';
import { apiClient, ApiError } from '../lib/apiClient';
import { renderWithProviders } from './testUtils';

function Bomb({ shouldThrow }) {
  if (shouldThrow) {
    throw new Error('Simulated render crash');
  }
  return <div>Recovered view</div>;
}

describe('ErrorBoundary, AppLayout, DataTable & DashboardPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('catches rendering errors in ErrorBoundary and supports reset recovery', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const user = userEvent.setup();
    let shouldThrow = true;

    const { rerender } = render(
      <ErrorBoundary
        onReset={() => {
          shouldThrow = false;
        }}
      >
        <Bomb shouldThrow={shouldThrow} />
      </ErrorBoundary>
    );

    expect(screen.getByRole('alert')).toHaveTextContent(/simulated render crash/i);

    rerender(
      <ErrorBoundary
        onReset={() => {
          shouldThrow = false;
        }}
      >
        <Bomb shouldThrow={false} />
      </ErrorBoundary>
    );

    await user.click(screen.getByRole('button', { name: /try again/i }));
    expect(screen.getByText('Recovered view')).toBeInTheDocument();
    consoleSpy.mockRestore();
  });

  it('renders DataTable loading, error with retry, and empty states', async () => {
    const user = userEvent.setup();
    const retryFn = vi.fn();

    const { rerender } = render(
      <DataTable columns={[]} data={[]} isLoading loadingLabel="Loading services..." />
    );
    expect(screen.getByRole('status')).toHaveTextContent('Loading services...');

    rerender(
      <DataTable
        columns={[]}
        data={[]}
        error={{ message: 'Database unavailable' }}
        onRetry={retryFn}
      />
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Database unavailable');
    await user.click(screen.getByRole('button', { name: /retry/i }));
    expect(retryFn).toHaveBeenCalledTimes(1);

    rerender(
      <DataTable
        columns={[]}
        data={[]}
        emptyTitle="No services"
        emptyDescription="Create your first service."
      />
    );
    expect(screen.getByText('No services')).toBeInTheDocument();
  });

  it('renders sidebar branding, navigation, user profile, logout, and empty dashboard state', async () => {
    const user = userEvent.setup();

    vi.spyOn(apiClient, 'get').mockImplementation((url) => {
      if (url === '/auth/me') {
        return Promise.resolve({
          data: {
            success: true,
            data: { user: { id: 'u1', name: 'Ananya Singh', email: 'ananya@opspulse.dev' } },
          },
        });
      }
      if (url === '/dashboard/summary') {
        return Promise.resolve({
          data: {
            success: true,
            data: {
              services: { total: 0, operational: 0, degraded: 0, down: 0, maintenance: 0 },
              incidents: {
                total: 0,
                active: 0,
                resolved: 0,
                bySeverity: { SEV1: 0, SEV2: 0, SEV3: 0, SEV4: 0 },
                activeBySeverity: { SEV1: 0, SEV2: 0, SEV3: 0, SEV4: 0 },
              },
              deployments: {
                total: 0,
                byStatus: { pending: 0, in_progress: 0, succeeded: 0, failed: 0, rolled_back: 0 },
                windowDays: 30,
                completedInWindow: 0,
                succeededInWindow: 0,
                failedInWindow: 0,
                rolledBackInWindow: 0,
                unsuccessfulInWindow: 0,
                successRate: null,
                dailyTrend: [],
              },
              recentDeployments: [],
              recentIncidentActivity: [],
            },
          },
        });
      }
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });

    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: { success: true, data: { message: 'Logged out successfully' } },
    });

    renderWithProviders(<App />, { initialEntries: ['/'] });

    expect(
      await screen.findByText(/your opspulse workspace is ready/i)
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^dashboard$/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^services$/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^deployments$/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^incidents$/i })).toBeInTheDocument();
    expect(screen.getByText('ananya@opspulse.dev')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /sign out/i }));

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith('/auth/logout');
    });
    expect(await screen.findByRole('heading', { name: /sign in/i })).toBeInTheDocument();
  });

  it('renders aggregated metrics, service breakdown, deployment chart, table, and incident activity with retry on error', async () => {
    const user = userEvent.setup();
    let summaryCalls = 0;

    vi.spyOn(apiClient, 'get').mockImplementation((url) => {
      if (url === '/auth/me') {
        return Promise.resolve({
          data: { success: true, data: { user: { id: 'u1', name: 'Alice', email: 'alice@opspulse.dev' } } },
        });
      }
      if (url === '/dashboard/summary') {
        summaryCalls += 1;
        if (summaryCalls === 1) {
          return Promise.reject(new ApiError('Summary timeout', 503, 'SERVICE_UNAVAILABLE'));
        }
        return Promise.resolve({
          data: {
            success: true,
            data: {
              services: { total: 4, operational: 2, degraded: 1, down: 1, maintenance: 0 },
              incidents: {
                total: 3,
                active: 2,
                resolved: 1,
                bySeverity: { SEV1: 1, SEV2: 1, SEV3: 1, SEV4: 0 },
                activeBySeverity: { SEV1: 1, SEV2: 1, SEV3: 0, SEV4: 0 },
              },
              deployments: {
                total: 5,
                byStatus: { pending: 0, in_progress: 1, succeeded: 3, failed: 1, rolled_back: 0 },
                windowDays: 30,
                completedInWindow: 4,
                succeededInWindow: 3,
                failedInWindow: 1,
                rolledBackInWindow: 0,
                unsuccessfulInWindow: 1,
                successRate: 75,
                dailyTrend: [
                  {
                    date: '2026-12-10',
                    succeeded: 2,
                    failed: 1,
                    rolledBack: 0,
                    unsuccessful: 1,
                    totalCompleted: 3,
                  },
                  {
                    date: '2026-12-11',
                    succeeded: 1,
                    failed: 0,
                    rolledBack: 0,
                    unsuccessful: 0,
                    totalCompleted: 1,
                  },
                ],
              },
              recentDeployments: [
                {
                  id: 'd1',
                  version: 'v2.1.0',
                  environment: 'production',
                  status: 'succeeded',
                  createdAt: new Date().toISOString(),
                  service: { id: 's1', name: 'payments-api' },
                },
              ],
              recentIncidentActivity: [
                {
                  id: 'upd1',
                  incidentId: 'inc1',
                  incidentTitle: 'Checkout latency spike',
                  severity: 'SEV1',
                  status: 'investigating',
                  serviceName: 'payments-api',
                  message: 'Investigating DB pool contention',
                  authorName: 'Alice',
                  createdAt: new Date().toISOString(),
                },
              ],
            },
          },
        });
      }
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });

    renderWithProviders(<DashboardPage />);

    expect(await screen.findByText('Summary timeout')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /retry/i }));

    expect(await screen.findByText('75%')).toBeInTheDocument();
    expect(screen.getByText('Service Status Breakdown')).toBeInTheDocument();
    expect(screen.getByText('Deployment Success Chart')).toBeInTheDocument();
    expect(screen.getByRole('table')).toHaveTextContent('v2.1.0');
    expect(screen.getByText('Checkout latency spike')).toBeInTheDocument();
    expect(screen.getByText('Investigating DB pool contention')).toBeInTheDocument();
  });
});
