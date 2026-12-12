import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { apiClient } from '../lib/apiClient';
import { DeploymentsPage } from '../pages/DeploymentsPage';
import { DeploymentDetailPage } from '../pages/DeploymentDetailPage';
import { queryKeys } from '../lib/queryKeys';
import { renderWithProviders } from './testUtils';

describe('DeploymentsPage & DeploymentDetailPage Workflows', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  const sampleServices = [
    { id: 'svc-1', name: 'payments-api', environment: 'production' },
    { id: 'svc-2', name: 'search-worker', environment: 'staging' },
  ];

  const sampleDeployments = [
    {
      id: 'dep-1',
      serviceId: 'svc-1',
      service: { id: 'svc-1', name: 'payments-api', environment: 'production' },
      version: 'v2.4.0',
      environment: 'production',
      status: 'pending',
      releaseNotes: 'Enable idempotent webhook processing.',
      failureReason: '',
      rollbackReason: '',
      startedAt: null,
      completedAt: null,
      rolledBackAt: null,
      createdAt: '2026-12-11T10:00:00.000Z',
    },
    {
      id: 'dep-2',
      serviceId: 'svc-2',
      service: { id: 'svc-2', name: 'search-worker', environment: 'staging' },
      version: 'v1.9.0',
      environment: 'staging',
      status: 'succeeded',
      releaseNotes: 'Index shard rebalancing.',
      failureReason: '',
      rollbackReason: '',
      startedAt: '2026-12-10T09:00:00.000Z',
      completedAt: '2026-12-10T09:04:00.000Z',
      rolledBackAt: null,
      createdAt: '2026-12-10T08:59:00.000Z',
    },
  ];

  it('displays workflow-ledger disclaimer, validates and plans a new deployment, and invalidates caches', async () => {
    const user = userEvent.setup();

    vi.spyOn(apiClient, 'get').mockImplementation((url) => {
      if (url === '/auth/me') {
        return Promise.resolve({
          data: { data: { user: { id: 'u1', name: 'Ananya', email: 'a@opspulse.dev' } } },
        });
      }
      if (url === '/services') {
        return Promise.resolve({
          data: {
            data: { services: sampleServices },
            meta: { page: 1, limit: 50, total: 2, totalPages: 1 },
          },
        });
      }
      if (url === '/deployments') {
        return Promise.resolve({
          data: {
            data: { deployments: sampleDeployments },
            meta: { page: 1, limit: 10, total: 2, totalPages: 1 },
          },
        });
      }
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });

    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: {
        data: {
          deployment: {
            id: 'dep-3',
            serviceId: 'svc-2',
            service: { id: 'svc-2', name: 'search-worker' },
            version: 'v1.10.0',
            environment: 'staging',
            status: 'pending',
            releaseNotes: 'Warm up index cache.',
            createdAt: new Date().toISOString(),
          },
        },
      },
    });

    const { queryClient } = renderWithProviders(<DeploymentsPage />);
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

    expect(
      await screen.findByText(/does not perform live cloud provisioning/i)
    ).toBeInTheDocument();
    expect(await screen.findByText('v2.4.0')).toBeInTheDocument();

    // Open Plan Deployment dialog
    await user.click(screen.getByRole('button', { name: /plan deployment/i }));
    const dialog = await screen.findByRole('dialog');

    // Submit without version -> Zod error
    await user.click(within(dialog).getByRole('button', { name: /plan deployment/i }));
    expect(await within(dialog).findByText(/version is required/i)).toBeInTheDocument();
    expect(postSpy).not.toHaveBeenCalled();

    // Select svc-2 -> auto-selects staging environment, fill version & release notes
    await user.selectOptions(within(dialog).getByLabelText(/service/i), 'svc-2');
    expect(within(dialog).getByLabelText(/environment/i)).toHaveValue('staging');

    await user.type(within(dialog).getByLabelText(/version \/ tag/i), 'v1.10.0');
    await user.type(
      within(dialog).getByLabelText(/release notes/i),
      'Warm up index cache.'
    );
    await user.click(within(dialog).getByRole('button', { name: /plan deployment/i }));

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith('/deployments', {
        serviceId: 'svc-2',
        version: 'v1.10.0',
        environment: 'staging',
        releaseNotes: 'Warm up index cache.',
      });
    });

    expect(
      await screen.findByText(/deployment v1\.10\.0 planned \(pending\)/i)
    ).toBeInTheDocument();
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: queryKeys.deployments.lists(),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.dashboard.all });
  });

  it('opens DeploymentDetailsModal with lifecycle history and transitions status', async () => {
    const user = userEvent.setup();

    vi.spyOn(apiClient, 'get').mockImplementation((url) => {
      if (url === '/auth/me') {
        return Promise.resolve({
          data: { data: { user: { id: 'u1', name: 'Ananya', email: 'a@opspulse.dev' } } },
        });
      }
      if (url === '/services') {
        return Promise.resolve({
          data: {
            data: { services: sampleServices },
            meta: { page: 1, limit: 50, total: 2, totalPages: 1 },
          },
        });
      }
      if (url === '/deployments') {
        return Promise.resolve({
          data: {
            data: { deployments: sampleDeployments },
            meta: { page: 1, limit: 10, total: 2, totalPages: 1 },
          },
        });
      }
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });

    const patchSpy = vi.spyOn(apiClient, 'patch').mockResolvedValueOnce({
      data: {
        data: {
          deployment: {
            ...sampleDeployments[0],
            status: 'in_progress',
            startedAt: new Date().toISOString(),
          },
        },
      },
    });

    renderWithProviders(<DeploymentsPage />);

    await screen.findByText('v2.4.0');

    // View deployment details modal
    await user.click(screen.getByRole('button', { name: /view v2\.4\.0 details/i }));
    const detailsDialog = await screen.findByRole('dialog');
    expect(within(detailsDialog).getByText('Deployment Planned')).toBeInTheDocument();
    expect(
      within(detailsDialog).getByText('Enable idempotent webhook processing.')
    ).toBeInTheDocument();

    // Advance status from inside details modal -> opens TransitionDeploymentModal
    await user.click(within(detailsDialog).getByRole('button', { name: /advance status/i }));
    const transitionDialog = await screen.findByRole('dialog');
    await user.click(
      within(transitionDialog).getByRole('button', { name: /confirm transition/i })
    );

    await waitFor(() => {
      expect(patchSpy).toHaveBeenCalledWith('/deployments/dep-1/status', {
        status: 'in_progress',
      });
    });

    expect(
      await screen.findByText(/deployment v2\.4\.0 transitioned to in progress/i)
    ).toBeInTheDocument();
  });

  it('supports search, service/environment/status filtering, clear filters, and pagination', async () => {
    const user = userEvent.setup();
    const recordedCalls = [];

    vi.spyOn(apiClient, 'get').mockImplementation((url, config) => {
      if (url === '/auth/me') {
        return Promise.resolve({
          data: { data: { user: { id: 'u1', name: 'Ananya', email: 'a@opspulse.dev' } } },
        });
      }
      if (url === '/services') {
        return Promise.resolve({
          data: {
            data: { services: sampleServices },
            meta: { page: 1, limit: 50, total: 2, totalPages: 1 },
          },
        });
      }
      if (url === '/deployments') {
        const params = config?.params || {};
        recordedCalls.push(params);
        if (params.q === 'missing-tag') {
          return Promise.resolve({
            data: {
              data: { deployments: [] },
              meta: { page: 1, limit: 10, total: 0, totalPages: 0 },
            },
          });
        }
        return Promise.resolve({
          data: {
            data: { deployments: sampleDeployments },
            meta: { page: params.page || 1, limit: 10, total: 15, totalPages: 2 },
          },
        });
      }
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });

    renderWithProviders(<DeploymentsPage />);
    await screen.findByText('v2.4.0');

    await user.click(screen.getByRole('button', { name: /next/i }));
    await waitFor(() => {
      expect(recordedCalls.some((c) => c.page === 2)).toBe(true);
    });

    await user.selectOptions(screen.getByLabelText(/filter deployments by service/i), 'svc-1');
    await user.selectOptions(
      screen.getByLabelText(/filter deployments by environment/i),
      'production'
    );
    await user.selectOptions(
      screen.getByLabelText(/filter deployments by status/i),
      'pending'
    );

    await waitFor(() => {
      expect(
        recordedCalls.some(
          (c) =>
            c.serviceId === 'svc-1' &&
            c.environment === 'production' &&
            c.status === 'pending' &&
            c.page === 1
        )
      ).toBe(true);
    });

    await user.type(screen.getByLabelText(/search deployments/i), 'missing-tag');
    expect(
      await screen.findByText(/no deployments match your filters/i)
    ).toBeInTheDocument();

    await user.click(screen.getAllByRole('button', { name: /clear filters/i })[0]);
    expect(await screen.findByText('v2.4.0')).toBeInTheDocument();
  });

  it('renders DeploymentDetailPage with lifecycle history and service deployment history without redundant unfiltered fetches', async () => {
    const getSpy = vi.spyOn(apiClient, 'get').mockImplementation((url, config) => {
      if (url === '/auth/me') {
        return Promise.resolve({
          data: { data: { user: { id: 'u1', name: 'Ananya', email: 'a@opspulse.dev' } } },
        });
      }
      if (url === '/deployments/dep-2') {
        return Promise.resolve({
          data: { data: { deployment: sampleDeployments[1] } },
        });
      }
      if (url === '/deployments') {
        expect(config?.params?.serviceId).toBe('svc-2');
        return Promise.resolve({
          data: {
            data: { deployments: [sampleDeployments[1]] },
            meta: { page: 1, limit: 6, total: 1, totalPages: 1 },
          },
        });
      }
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });

    renderWithProviders(
      <Routes>
        <Route path="/deployments/:id" element={<DeploymentDetailPage />} />
      </Routes>,
      { initialEntries: ['/deployments/dep-2'] }
    );

    expect(
      await screen.findByRole('heading', { name: 'v1.9.0' })
    ).toBeInTheDocument();
    expect(screen.getByText('Deployment Lifecycle History')).toBeInTheDocument();
    expect(screen.getByText('Service Deployment History')).toBeInTheDocument();
    expect(screen.getByText('Deployment Succeeded')).toBeInTheDocument();
    expect(screen.getByText('4m 0s')).toBeInTheDocument();
    expect(
      getSpy.mock.calls.filter(([url]) => url === '/deployments')
    ).toHaveLength(1);
  });
});
