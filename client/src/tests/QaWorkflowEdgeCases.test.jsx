import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { render } from '@testing-library/react';
import { apiClient, ApiError } from '../lib/apiClient';
import { createQueryClient } from '../lib/queryClient';
import { queryKeys } from '../lib/queryKeys';
import { AuthProvider } from '../context/AuthContext';
import { ServiceDetailPage } from '../pages/ServiceDetailPage';
import { DeploymentsPage } from '../pages/DeploymentsPage';
import { IncidentsPage } from '../pages/IncidentsPage';
import { IncidentDetailPage } from '../pages/IncidentDetailPage';
import { EditIncidentModal } from '../features/incidents/EditIncidentModal';
import { TransitionDeploymentModal } from '../features/deployments/TransitionDeploymentModal';
import App from '../App';
import { renderWithProviders } from './testUtils';

describe('QA Review: Frontend Edge Cases, Cache Isolation, Modal Stability & Error States', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  const sampleServices = [
    {
      id: 'svc-1',
      name: 'payments-api',
      description: 'Core checkout processor',
      environment: 'production',
      operationalStatus: 'operational',
      owner: 'Checkout Team',
      repositoryUrl: 'https://github.com/opspulse/payments-api',
      createdAt: '2026-12-10T10:00:00.000Z',
      updatedAt: '2026-12-11T10:00:00.000Z',
    },
    {
      id: 'svc-2',
      name: 'search-worker',
      description: 'Async indexing jobs',
      environment: 'staging',
      operationalStatus: 'degraded',
      owner: 'Search Team',
      repositoryUrl: '',
      createdAt: '2026-12-10T10:00:00.000Z',
      updatedAt: '2026-12-11T10:00:00.000Z',
    },
  ];

  it('P1: preserves defaultServiceId and service environment when opening CreateDeploymentModal from uncached ServiceDetailPage', async () => {
    const user = userEvent.setup();

    vi.spyOn(apiClient, 'get').mockImplementation((url) => {
      if (url === '/auth/me') {
        return Promise.resolve({
          data: { data: { user: { id: 'u1', name: 'QA', email: 'qa@opspulse.dev' } } },
        });
      }
      if (url === '/services/svc-2') {
        return Promise.resolve({ data: { data: { service: sampleServices[1] } } });
      }
      if (url === '/services') {
        // Delayed async response simulating cold services cache
        return new Promise((resolve) =>
          setTimeout(() => {
            resolve({
              data: {
                data: { services: sampleServices },
                meta: { page: 1, limit: 50, total: 2, totalPages: 1 },
              },
            });
          }, 25)
        );
      }
      if (url === '/deployments') {
        return Promise.resolve({
          data: { data: { deployments: [] }, meta: { page: 1, limit: 5, total: 0, totalPages: 0 } },
        });
      }
      if (url === '/incidents') {
        return Promise.resolve({
          data: { data: { incidents: [] }, meta: { page: 1, limit: 5, total: 0, totalPages: 0 } },
        });
      }
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });

    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: {
        data: {
          deployment: {
            id: 'dep-99',
            serviceId: 'svc-2',
            service: sampleServices[1],
            version: 'v3.0.1',
            environment: 'staging',
            status: 'pending',
          },
        },
      },
    });

    renderWithProviders(
      <Routes>
        <Route path="/services/:id" element={<ServiceDetailPage />} />
      </Routes>,
      { initialEntries: ['/services/svc-2'] }
    );

    expect(await screen.findByRole('heading', { name: 'search-worker' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^deploy$/i }));
    const dialog = await screen.findByRole('dialog');

    await waitFor(() => {
      expect(within(dialog).getByLabelText(/service/i)).toHaveValue('svc-2');
      expect(within(dialog).getByLabelText(/environment/i)).toHaveValue('staging');
    });

    await user.type(within(dialog).getByLabelText(/version \/ tag/i), 'v3.0.1');
    await user.click(within(dialog).getByRole('button', { name: /plan deployment/i }));

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith('/deployments', {
        serviceId: 'svc-2',
        version: 'v3.0.1',
        environment: 'staging',
        releaseNotes: '',
      });
    });
  });

  it('P1: preserves defaultServiceId when opening CreateIncidentModal from uncached ServiceDetailPage', async () => {
    const user = userEvent.setup();

    vi.spyOn(apiClient, 'get').mockImplementation((url) => {
      if (url === '/auth/me') {
        return Promise.resolve({
          data: { data: { user: { id: 'u1', name: 'QA', email: 'qa@opspulse.dev' } } },
        });
      }
      if (url === '/services/svc-2') {
        return Promise.resolve({ data: { data: { service: sampleServices[1] } } });
      }
      if (url === '/services') {
        return new Promise((resolve) =>
          setTimeout(() => {
            resolve({
              data: {
                data: { services: sampleServices },
                meta: { page: 1, limit: 50, total: 2, totalPages: 1 },
              },
            });
          }, 25)
        );
      }
      if (url === '/deployments') {
        return Promise.resolve({
          data: { data: { deployments: [] }, meta: { page: 1, limit: 20, total: 0, totalPages: 0 } },
        });
      }
      if (url === '/incidents') {
        return Promise.resolve({
          data: { data: { incidents: [] }, meta: { page: 1, limit: 5, total: 0, totalPages: 0 } },
        });
      }
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });

    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: {
        data: {
          incident: {
            id: 'inc-77',
            serviceId: 'svc-2',
            title: 'Staging indexing stall',
            description: 'Indexing backlog grew past 50k.',
            severity: 'SEV2',
            status: 'open',
            updates: [],
          },
        },
      },
    });

    renderWithProviders(
      <Routes>
        <Route path="/services/:id" element={<ServiceDetailPage />} />
      </Routes>,
      { initialEntries: ['/services/svc-2'] }
    );

    expect(await screen.findByRole('heading', { name: 'search-worker' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /report incident/i }));
    const dialog = await screen.findByRole('dialog');

    await waitFor(() => {
      expect(within(dialog).getByLabelText(/affected service/i)).toHaveValue('svc-2');
    });

    await user.type(within(dialog).getByLabelText(/incident title/i), 'Staging indexing stall');
    await user.type(
      within(dialog).getByLabelText(/description/i),
      'Indexing backlog grew past 50k.'
    );
    await user.click(within(dialog).getByRole('button', { name: /open incident/i }));

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith('/incidents', {
        serviceId: 'svc-2',
        title: 'Staging indexing stall',
        description: 'Indexing backlog grew past 50k.',
        severity: 'SEV2',
      });
    });
  });

  it('P1: preserves unsaved edits in open EditIncidentModal and TransitionDeploymentModal across background object refetches', async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: { data: { user: { id: 'u1', name: 'QA', email: 'qa@opspulse.dev' } } },
    });

    const initialIncident = {
      id: 'inc-1',
      title: 'Initial incident title',
      description: 'Initial description',
      severity: 'SEV2',
      status: 'investigating',
    };

    const queryClient = createQueryClient({ defaultOptions: { queries: { retry: false } } });
    const { rerender } = render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <AuthProvider>
            <EditIncidentModal incident={initialIncident} isOpen onClose={vi.fn()} />
          </AuthProvider>
        </MemoryRouter>
      </QueryClientProvider>
    );

    const titleInput = await screen.findByLabelText(/incident title/i);
    await user.clear(titleInput);
    await user.type(titleInput, 'Unsaved edited title');

    // Simulate TanStack Query refetch producing a fresh incident object reference
    rerender(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <AuthProvider>
            <EditIncidentModal incident={{ ...initialIncident }} isOpen onClose={vi.fn()} />
          </AuthProvider>
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(screen.getByLabelText(/incident title/i)).toHaveValue('Unsaved edited title');

    const initialDeployment = {
      id: 'dep-1',
      version: 'v1.0.0',
      status: 'in_progress',
    };

    rerender(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <AuthProvider>
            <TransitionDeploymentModal deployment={initialDeployment} onClose={vi.fn()} />
          </AuthProvider>
        </MemoryRouter>
      </QueryClientProvider>
    );

    await user.selectOptions(screen.getByLabelText(/target status/i), 'failed');
    await user.type(screen.getByLabelText(/failure reason/i), 'Partial typed reason');

    rerender(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <AuthProvider>
            <TransitionDeploymentModal deployment={{ ...initialDeployment }} onClose={vi.fn()} />
          </AuthProvider>
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(screen.getByLabelText(/target status/i)).toHaveValue('failed');
    expect(screen.getByLabelText(/failure reason/i)).toHaveValue('Partial typed reason');
  });

  it('P2: renders safe non-link label without /services/null for resolved incidents whose parent service was deleted', async () => {
    const orphanedIncident = {
      id: 'inc-orphan',
      serviceId: null,
      deploymentId: null,
      title: 'Legacy outage prior to decommission',
      description: 'Resolved before service removal.',
      severity: 'SEV3',
      status: 'resolved',
      startedAt: '2026-12-10T10:00:00.000Z',
      resolvedAt: '2026-12-10T10:30:00.000Z',
      updates: [
        {
          id: 'u1',
          message: 'Incident opened',
          status: 'open',
          createdAt: '2026-12-10T10:00:00.000Z',
          author: { name: 'QA' },
        },
        {
          id: 'u2',
          message: 'Resolved',
          status: 'resolved',
          createdAt: '2026-12-10T10:30:00.000Z',
          author: { name: 'QA' },
        },
      ],
    };

    vi.spyOn(apiClient, 'get').mockImplementation((url) => {
      if (url === '/auth/me') {
        return Promise.resolve({
          data: { data: { user: { id: 'u1', name: 'QA', email: 'qa@opspulse.dev' } } },
        });
      }
      if (url === '/services') {
        return Promise.resolve({
          data: { data: { services: [] }, meta: { page: 1, limit: 50, total: 0, totalPages: 0 } },
        });
      }
      if (url === '/incidents') {
        return Promise.resolve({
          data: {
            data: { incidents: [orphanedIncident] },
            meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
          },
        });
      }
      if (url === '/incidents/inc-orphan') {
        return Promise.resolve({ data: { data: { incident: orphanedIncident } } });
      }
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });

    const { unmount } = renderWithProviders(<IncidentsPage />);
    expect(await screen.findByText('Legacy outage prior to decommission')).toBeInTheDocument();
    expect(screen.getByText(/deleted service/i)).toBeInTheDocument();
    expect(document.querySelector('a[href="/services/null"]')).toBeNull();
    unmount();

    renderWithProviders(
      <Routes>
        <Route path="/incidents/:id" element={<IncidentDetailPage />} />
      </Routes>,
      { initialEntries: ['/incidents/inc-orphan'] }
    );

    expect(
      await screen.findByRole('heading', { name: 'Legacy outage prior to decommission' })
    ).toBeInTheDocument();
    expect(screen.getByText(/deleted service/i)).toBeInTheDocument();
    expect(document.querySelector('a[href="/services/null"]')).toBeNull();
  });

  it('P2: surfaces service catalog fetch failure on DeploymentsPage and IncidentsPage instead of masking it as empty workspace', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation((url) => {
      if (url === '/auth/me') {
        return Promise.resolve({
          data: { data: { user: { id: 'u1', name: 'QA', email: 'qa@opspulse.dev' } } },
        });
      }
      if (url === '/services') {
        return Promise.reject(new ApiError('Service directory unavailable', 500, 'INTERNAL_ERROR'));
      }
      if (url === '/deployments') {
        return Promise.resolve({
          data: { data: { deployments: [] }, meta: { page: 1, limit: 10, total: 0, totalPages: 0 } },
        });
      }
      if (url === '/incidents') {
        return Promise.resolve({
          data: { data: { incidents: [] }, meta: { page: 1, limit: 10, total: 0, totalPages: 0 } },
        });
      }
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });

    const { unmount } = renderWithProviders(<DeploymentsPage />);
    expect(await screen.findByText(/service directory unavailable/i)).toBeInTheDocument();
    expect(screen.queryByText(/register a service first/i)).not.toBeInTheDocument();
    unmount();

    renderWithProviders(<IncidentsPage />);
    expect(await screen.findByText(/service directory unavailable/i)).toBeInTheDocument();
    expect(screen.queryByText(/register a service first/i)).not.toBeInTheDocument();
  });

  it('P0/P2: purges previous user cached data on account switch and handles ProtectedRoute authError & 404 route', async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, 'get').mockImplementation((url) => {
      if (url === '/auth/me') {
        return Promise.reject(new ApiError('Authentication required', 401, 'AUTH_REQUIRED'));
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

    vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: {
        data: { user: { id: 'bob-id', name: 'Bob SRE', email: 'bob@opspulse.dev' } },
      },
    });

    const queryClient = createQueryClient({ defaultOptions: { queries: { retry: false } } });
    // Pre-seed stale cache left from another user session
    queryClient.setQueryData(queryKeys.services.list({}), {
      services: [{ id: 'alice-secret', name: 'alice-private-svc' }],
    });

    renderWithProviders(<App />, {
      initialEntries: ['/login'],
      queryClient,
    });

    await screen.findByRole('heading', { name: /sign in/i });
    await user.type(screen.getByLabelText(/email/i), 'bob@opspulse.dev');
    await user.type(screen.getByLabelText(/password/i), 'StrongPass123');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(
      await screen.findByRole('heading', { name: /operational dashboard/i })
    ).toBeInTheDocument();
    expect(queryClient.getQueryData(queryKeys.services.list({}))).toBeUndefined();
  });

  it('P2: renders ProtectedRoute session error retry and NotFoundPage 404 view for unknown routes', async () => {
    const user = userEvent.setup();
    let failAuth = true;

    vi.spyOn(apiClient, 'get').mockImplementation((url) => {
      if (url === '/auth/me') {
        if (failAuth) {
          return Promise.reject(new ApiError('API temporarily unreachable', 503, 'SERVICE_UNAVAILABLE'));
        }
        return Promise.resolve({
          data: { data: { user: { id: 'u1', name: 'QA', email: 'qa@opspulse.dev' } } },
        });
      }
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });

    renderWithProviders(<App />, { initialEntries: ['/does-not-exist'] });

    expect(
      await screen.findByText(/could not verify your session/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/api temporarily unreachable/i)).toBeInTheDocument();

    failAuth = false;
    await user.click(screen.getByRole('button', { name: /retry/i }));

    expect(await screen.findByText(/page not found/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /return to dashboard/i })).toBeInTheDocument();
  });
});
