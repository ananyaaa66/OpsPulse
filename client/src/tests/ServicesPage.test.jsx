import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { apiClient, ApiError } from '../lib/apiClient';
import { ServicesPage } from '../pages/ServicesPage';
import { queryKeys } from '../lib/queryKeys';
import { renderWithProviders } from './testUtils';

describe('ServicesPage Complete CRUD, Search, Filtering, Pagination & Feedback', () => {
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
      description: 'Processes credit card charges',
      environment: 'production',
      operationalStatus: 'operational',
      owner: 'Checkout Squad',
      repositoryUrl: 'https://github.com/opspulse/payments-api',
      createdAt: '2026-12-10T10:00:00.000Z',
      updatedAt: '2026-12-11T12:00:00.000Z',
    },
    {
      id: 'svc-2',
      name: 'search-indexer',
      description: 'Builds catalog indexes',
      environment: 'staging',
      operationalStatus: 'degraded',
      owner: 'Discovery Team',
      repositoryUrl: '',
      createdAt: '2026-12-09T10:00:00.000Z',
      updatedAt: '2026-12-11T10:00:00.000Z',
    },
  ];

  it('validates create dialog with Zod, invalidates caches, and displays success feedback', async () => {
    const user = userEvent.setup();
    const listRefetchParams = [];

    vi.spyOn(apiClient, 'get').mockImplementation((url, config) => {
      if (url === '/auth/me') {
        return Promise.resolve({
          data: { data: { user: { id: 'u1', name: 'Ananya', email: 'a@opspulse.dev' } } },
        });
      }
      if (url === '/services') {
        listRefetchParams.push(config?.params);
        return Promise.resolve({
          data: {
            data: { services: sampleServices },
            meta: { page: 1, limit: 10, total: 2, totalPages: 1 },
          },
        });
      }
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });

    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: {
        data: {
          service: {
            id: 'svc-3',
            name: 'webhook-relay',
            description: 'Delivers signed webhooks',
            environment: 'production',
            operationalStatus: 'operational',
            owner: 'Ananya',
            repositoryUrl: 'https://github.com/opspulse/webhook-relay',
          },
        },
      },
    });

    const { queryClient } = renderWithProviders(<ServicesPage />);
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

    expect(await screen.findByText('payments-api')).toBeInTheDocument();
    expect(screen.getByText('search-indexer')).toBeInTheDocument();

    // Open Add Service modal
    await user.click(screen.getByRole('button', { name: /add service/i }));

    // Submit with invalid name & invalid URL -> Zod blocks request
    await user.type(screen.getByLabelText(/service name/i), 'a');
    await user.type(screen.getByLabelText(/repository url/i), 'ftp://bad');
    await user.click(screen.getByRole('button', { name: /create service/i }));

    expect(
      await screen.findByText(/service name must be at least 2 characters/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/enter a valid http:\/\/ or https:\/\/ url/i)
    ).toBeInTheDocument();
    expect(postSpy).not.toHaveBeenCalled();

    // Fix fields and submit
    await user.clear(screen.getByLabelText(/service name/i));
    await user.type(screen.getByLabelText(/service name/i), 'webhook-relay');
    await user.clear(screen.getByLabelText(/repository url/i));
    await user.type(
      screen.getByLabelText(/repository url/i),
      'https://github.com/opspulse/webhook-relay'
    );
    await user.click(screen.getByRole('button', { name: /create service/i }));

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith(
        '/services',
        expect.objectContaining({ name: 'webhook-relay' })
      );
    });

    expect(
      await screen.findByText(/service "webhook-relay" created successfully/i)
    ).toBeInTheDocument();
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.services.lists() });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.dashboard.all });
  });

  it('opens ServiceDetailsModal and edits an existing service via PATCH /services/:id', async () => {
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
            meta: { page: 1, limit: 10, total: 2, totalPages: 1 },
          },
        });
      }
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });

    const patchSpy = vi.spyOn(apiClient, 'patch').mockResolvedValueOnce({
      data: {
        data: {
          service: {
            ...sampleServices[0],
            operationalStatus: 'degraded',
          },
        },
      },
    });

    renderWithProviders(<ServicesPage />);

    await screen.findByText('payments-api');

    // View details modal
    await user.click(screen.getByRole('button', { name: /view payments-api details/i }));
    const detailsDialog = await screen.findByRole('dialog');
    expect(within(detailsDialog).getByText('Processes credit card charges')).toBeInTheDocument();

    // Switch to Edit Service modal from details dialog
    await user.click(within(detailsDialog).getByRole('button', { name: /edit service/i }));
    const editDialog = await screen.findByRole('dialog');
    await user.selectOptions(
      within(editDialog).getByLabelText(/operational status/i),
      'degraded'
    );
    await user.click(within(editDialog).getByRole('button', { name: /save changes/i }));

    await waitFor(() => {
      expect(patchSpy).toHaveBeenCalledWith('/services/svc-1', expect.objectContaining({
        operationalStatus: 'degraded',
      }));
    });

    expect(
      await screen.findByText(/service "payments-api" updated successfully/i)
    ).toBeInTheDocument();
  });

  it('supports search, filtering, clear filters, and pagination queries', async () => {
    const user = userEvent.setup();
    const recordedCalls = [];

    vi.spyOn(apiClient, 'get').mockImplementation((url, config) => {
      if (url === '/auth/me') {
        return Promise.resolve({
          data: { data: { user: { id: 'u1', name: 'Ananya', email: 'a@opspulse.dev' } } },
        });
      }
      if (url === '/services') {
        const params = config?.params || {};
        recordedCalls.push(params);
        if (params.q === 'nonexistent') {
          return Promise.resolve({
            data: { data: { services: [] }, meta: { page: 1, limit: 10, total: 0, totalPages: 0 } },
          });
        }
        return Promise.resolve({
          data: {
            data: { services: sampleServices },
            meta: { page: params.page || 1, limit: 10, total: 12, totalPages: 2 },
          },
        });
      }
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });

    renderWithProviders(<ServicesPage />);

    await screen.findByText('payments-api');

    // Pagination Next -> page: 2
    await user.click(screen.getByRole('button', { name: /next/i }));
    await waitFor(() => {
      expect(recordedCalls.some((c) => c.page === 2)).toBe(true);
    });

    // Filter by environment & status -> resets page to 1
    await user.selectOptions(screen.getByLabelText(/filter by environment/i), 'staging');
    await user.selectOptions(
      screen.getByLabelText(/filter by operational status/i),
      'degraded'
    );

    await waitFor(() => {
      expect(
        recordedCalls.some(
          (c) => c.environment === 'staging' && c.operationalStatus === 'degraded' && c.page === 1
        )
      ).toBe(true);
    });

    // Search returning empty filtered state -> Clear filters button resets
    await user.type(screen.getByLabelText(/search services/i), 'nonexistent');
    expect(
      await screen.findByText(/no services match your filters/i)
    ).toBeInTheDocument();

    await user.click(screen.getAllByRole('button', { name: /clear filters/i })[0]);
    expect(await screen.findByText('payments-api')).toBeInTheDocument();
  });

  it('handles delete confirmation errors (409 dependencies) and deletes cleanly on success', async () => {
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
            meta: { page: 1, limit: 10, total: 2, totalPages: 1 },
          },
        });
      }
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });

    const deleteSpy = vi
      .spyOn(apiClient, 'delete')
      .mockRejectedValueOnce(
        new ApiError(
          'Cannot delete service while related deployments or active incidents exist',
          409,
          'SERVICE_HAS_DEPENDENCIES'
        )
      )
      .mockResolvedValueOnce({
        data: { data: { message: 'Service deleted successfully', id: 'svc-2' } },
      });

    renderWithProviders(<ServicesPage />);

    await screen.findByText('payments-api');

    // First delete fails with 409 conflict feedback
    await user.click(screen.getByRole('button', { name: /delete payments-api/i }));
    await user.click(screen.getByRole('button', { name: /delete service/i }));

    const alerts = await screen.findAllByText(
      /cannot delete service while related deployments or active incidents exist/i
    );
    expect(alerts.length).toBeGreaterThanOrEqual(1);

    await user.click(screen.getByRole('button', { name: /cancel/i }));

    // Second delete succeeds and shows success banner
    await user.click(screen.getByRole('button', { name: /delete search-indexer/i }));
    await user.click(screen.getByRole('button', { name: /delete service/i }));

    await waitFor(() => {
      expect(deleteSpy).toHaveBeenCalledWith('/services/svc-2');
    });

    expect(
      await screen.findByText(/service "search-indexer" deleted successfully/i)
    ).toBeInTheDocument();
  });
});
