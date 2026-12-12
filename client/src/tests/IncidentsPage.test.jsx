import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { apiClient, ApiError } from '../lib/apiClient';
import { IncidentsPage } from '../pages/IncidentsPage';
import { IncidentDetailPage } from '../pages/IncidentDetailPage';
import { queryKeys } from '../lib/queryKeys';
import { renderWithProviders } from './testUtils';

describe('IncidentsPage & IncidentDetailPage Workflows', () => {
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
      version: 'v2.5.0',
      environment: 'production',
      status: 'succeeded',
    },
  ];

  const activeIncident = {
    id: 'inc-1',
    serviceId: 'svc-1',
    deploymentId: 'dep-1',
    service: { id: 'svc-1', name: 'payments-api', environment: 'production' },
    title: 'Checkout 502 spike',
    description: 'Elevated upstream timeouts across us-east checkout endpoints.',
    severity: 'SEV1',
    status: 'investigating',
    startedAt: '2026-12-12T01:00:00.000Z',
    resolvedAt: null,
    updates: [
      {
        id: 'upd-1',
        message: 'Incident opened',
        status: 'open',
        createdAt: '2026-12-12T01:00:00.000Z',
        author: { name: 'Ananya' },
      },
      {
        id: 'upd-2',
        message: 'Confirmed latency spike after v2.5.0 rollout.',
        status: 'investigating',
        createdAt: '2026-12-12T01:05:00.000Z',
        author: { name: 'Ananya' },
      },
    ],
  };

  it('validates and creates an incident with service/deployment association and invalidates caches', async () => {
    const user = userEvent.setup();

    const getSpy = vi.spyOn(apiClient, 'get').mockImplementation((url, config) => {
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
        expect(config?.params?.limit).toBeGreaterThanOrEqual(1);
        return Promise.resolve({
          data: {
            data: { deployments: sampleDeployments },
            meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
          },
        });
      }
      if (url === '/incidents') {
        return Promise.resolve({
          data: {
            data: { incidents: [activeIncident] },
            meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
          },
        });
      }
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });

    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: {
        data: {
          incident: {
            id: 'inc-2',
            serviceId: 'svc-1',
            deploymentId: 'dep-1',
            title: 'Payment webhook queue lag',
            description: 'Webhook queue depth exceeded 10k.',
            severity: 'SEV2',
            status: 'open',
            updates: [],
          },
        },
      },
    });

    const { queryClient } = renderWithProviders(<IncidentsPage />);
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

    expect(await screen.findByText('Checkout 502 spike')).toBeInTheDocument();
    expect(within(screen.getByRole('table')).getByText('SEV1')).toBeInTheDocument();
    expect(getSpy).not.toHaveBeenCalledWith('/deployments', expect.anything());

    // Open Create Incident modal
    await user.click(screen.getByRole('button', { name: /report incident/i }));
    const dialog = await screen.findByRole('dialog');

    // Submit empty -> Zod errors
    await user.click(within(dialog).getByRole('button', { name: /open incident/i }));
    expect(
      await within(dialog).findByText(/title must be at least 3 characters/i)
    ).toBeInTheDocument();
    expect(postSpy).not.toHaveBeenCalled();

    // Fill fields and select optional related deployment
    await waitFor(() => {
      expect(within(dialog).getByLabelText(/related deployment/i)).not.toBeDisabled();
    });
    await user.selectOptions(within(dialog).getByLabelText(/related deployment/i), 'dep-1');
    await user.selectOptions(within(dialog).getByLabelText(/severity/i), 'SEV2');
    await user.type(
      within(dialog).getByLabelText(/incident title/i),
      'Payment webhook queue lag'
    );
    await user.type(
      within(dialog).getByLabelText(/description/i),
      'Webhook queue depth exceeded 10k.'
    );
    await user.click(within(dialog).getByRole('button', { name: /open incident/i }));

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith('/incidents', {
        serviceId: 'svc-1',
        deploymentId: 'dep-1',
        severity: 'SEV2',
        title: 'Payment webhook queue lag',
        description: 'Webhook queue depth exceeded 10k.',
      });
    });

    expect(
      await screen.findByText(/incident "Payment webhook queue lag" \(SEV2\) opened/i)
    ).toBeInTheDocument();
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: queryKeys.incidents.lists(),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.dashboard.all });
  });

  it('supports search, service/severity/status filters, clear filters, and pagination', async () => {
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
      if (url === '/incidents') {
        const params = config?.params || {};
        recordedCalls.push(params);
        if (params.q === 'no-such-incident') {
          return Promise.resolve({
            data: {
              data: { incidents: [] },
              meta: { page: 1, limit: 10, total: 0, totalPages: 0 },
            },
          });
        }
        return Promise.resolve({
          data: {
            data: { incidents: [activeIncident] },
            meta: { page: params.page || 1, limit: 10, total: 14, totalPages: 2 },
          },
        });
      }
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });

    renderWithProviders(<IncidentsPage />);
    await screen.findByText('Checkout 502 spike');

    await user.click(screen.getByRole('button', { name: /next/i }));
    await waitFor(() => {
      expect(recordedCalls.some((c) => c.page === 2)).toBe(true);
    });

    await user.selectOptions(screen.getByLabelText(/filter incidents by service/i), 'svc-1');
    await user.selectOptions(
      screen.getByLabelText(/filter incidents by severity/i),
      'SEV1'
    );
    await user.selectOptions(
      screen.getByLabelText(/filter incidents by status/i),
      'investigating'
    );

    await waitFor(() => {
      expect(
        recordedCalls.some(
          (c) =>
            c.serviceId === 'svc-1' &&
            c.severity === 'SEV1' &&
            c.status === 'investigating' &&
            c.page === 1
        )
      ).toBe(true);
    });

    await user.type(screen.getByLabelText(/search incidents/i), 'no-such-incident');
    expect(
      await screen.findByText(/no incidents match your filters/i)
    ).toBeInTheDocument();

    await user.click(screen.getAllByRole('button', { name: /clear filters/i })[0]);
    expect(await screen.findByText('Checkout 502 spike')).toBeInTheDocument();
  });

  it('displays IncidentDetailPage full history, transitions to resolved with resolution details, and handles timeline errors', async () => {
    const user = userEvent.setup();

    vi.spyOn(apiClient, 'get').mockImplementation((url) => {
      if (url === '/auth/me') {
        return Promise.resolve({
          data: { data: { user: { id: 'u1', name: 'Ananya', email: 'a@opspulse.dev' } } },
        });
      }
      if (url === '/incidents/inc-1') {
        return Promise.resolve({
          data: { data: { incident: activeIncident } },
        });
      }
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });

    const resolvedIncident = {
      ...activeIncident,
      status: 'resolved',
      resolvedAt: '2026-12-12T01:35:00.000Z',
      updates: [
        ...activeIncident.updates,
        {
          id: 'upd-3',
          message: 'Rolled back v2.5.0 and confirmed 0% 502 error rate.',
          status: 'resolved',
          createdAt: '2026-12-12T01:35:00.000Z',
          author: { name: 'Ananya' },
        },
      ],
    };

    const patchSpy = vi.spyOn(apiClient, 'patch').mockResolvedValueOnce({
      data: { data: { incident: resolvedIncident } },
    });

    const postSpy = vi
      .spyOn(apiClient, 'post')
      .mockRejectedValueOnce(new ApiError('Server failed to save note', 500, 'INTERNAL_ERROR'))
      .mockResolvedValueOnce({
        data: {
          data: {
            update: {
              id: 'upd-4',
              message: 'Published post-incident follow-up items.',
              status: null,
              createdAt: '2026-12-12T01:40:00.000Z',
            },
            incident: {
              ...resolvedIncident,
              updates: [
                ...resolvedIncident.updates,
                {
                  id: 'upd-4',
                  message: 'Published post-incident follow-up items.',
                  status: null,
                  createdAt: '2026-12-12T01:40:00.000Z',
                  author: { name: 'Ananya' },
                },
              ],
            },
          },
        },
      });

    renderWithProviders(
      <Routes>
        <Route path="/incidents/:id" element={<IncidentDetailPage />} />
      </Routes>,
      { initialEntries: ['/incidents/inc-1'] }
    );

    expect(
      await screen.findByText('Elevated upstream timeouts across us-east checkout endpoints.')
    ).toBeInTheDocument();
    expect(screen.getByText('Incident opened')).toBeInTheDocument();
    expect(
      screen.getByText('Confirmed latency spike after v2.5.0 rollout.')
    ).toBeInTheDocument();
    expect(screen.getByText('Pending resolution')).toBeInTheDocument();

    // Transition status to resolved -> retains earlier entries & renders resolution details
    await user.click(screen.getByRole('button', { name: /update status/i }));
    const dialog = await screen.findByRole('dialog');
    await user.selectOptions(within(dialog).getByLabelText(/next status/i), 'resolved');
    await user.type(
      within(dialog).getByLabelText(/timeline note/i),
      'Rolled back v2.5.0 and confirmed 0% 502 error rate.'
    );
    await user.click(within(dialog).getByRole('button', { name: /save status/i }));

    await waitFor(() => {
      expect(patchSpy).toHaveBeenCalledWith('/incidents/inc-1/status', {
        status: 'resolved',
        message: 'Rolled back v2.5.0 and confirmed 0% 502 error rate.',
      });
    });

    // Resolution details + all prior entries retained
    expect(await screen.findByText('35m 0s')).toBeInTheDocument();
    expect(screen.getByText('Resolution Note')).toBeInTheDocument();
    expect(screen.getByText('Incident opened')).toBeInTheDocument();
    expect(
      screen.getByText('Confirmed latency spike after v2.5.0 rollout.')
    ).toBeInTheDocument();

    // Timeline note error handled cleanly, then retry succeeds
    await user.type(
      screen.getByLabelText(/update message/i),
      'Published post-incident follow-up items.'
    );
    await user.click(screen.getByRole('button', { name: /post update/i }));
    expect(await screen.findByText('Server failed to save note')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /post update/i }));
    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledTimes(2);
    });
    expect(
      await screen.findByText('Published post-incident follow-up items.')
    ).toBeInTheDocument();
  });
});
