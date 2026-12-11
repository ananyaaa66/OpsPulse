import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { apiClient } from '../lib/apiClient';
import { ServicesPage } from '../pages/ServicesPage';
import { DeploymentsPage } from '../pages/DeploymentsPage';
import { IncidentDetailPage } from '../pages/IncidentDetailPage';
import { renderWithProviders } from './testUtils';

describe('Services, Deployments & Incident Timeline Workflows', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('creates a new service via ServiceFormModal and submits to POST /services', async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, 'get').mockImplementation((url) => {
      if (url === '/auth/me') {
        return Promise.resolve({
          data: { data: { user: { id: 'u1', name: 'Ananya', email: 'a@opspulse.dev' } } },
        });
      }
      if (url === '/services') {
        return Promise.resolve({
          data: { data: { services: [] }, meta: { page: 1, limit: 10, total: 0, totalPages: 0 } },
        });
      }
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });

    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: {
        data: {
          service: {
            id: 's1',
            name: 'orders-api',
            environment: 'production',
            operationalStatus: 'operational',
            owner: 'Ananya',
          },
        },
      },
    });

    renderWithProviders(<ServicesPage />);

    await screen.findByText(/no services registered/i);
    await user.click(screen.getAllByRole('button', { name: /add service/i })[0]);

    await user.type(screen.getByLabelText(/service name/i), 'orders-api');
    await user.click(screen.getByRole('button', { name: /create service/i }));

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith(
        '/services',
        expect.objectContaining({
          name: 'orders-api',
          environment: 'production',
          operationalStatus: 'operational',
        })
      );
    });
  });

  it('requires failureReason in TransitionDeploymentModal when transitioning to failed', async () => {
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
            data: { services: [{ id: 's1', name: 'orders-api', environment: 'production' }] },
            meta: { page: 1, limit: 50, total: 1, totalPages: 1 },
          },
        });
      }
      if (url === '/deployments') {
        return Promise.resolve({
          data: {
            data: {
              deployments: [
                {
                  id: 'd1',
                  serviceId: 's1',
                  service: { id: 's1', name: 'orders-api' },
                  version: 'v1.0.0',
                  environment: 'production',
                  status: 'in_progress',
                  createdAt: new Date().toISOString(),
                },
              ],
            },
            meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
          },
        });
      }
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });

    const patchSpy = vi.spyOn(apiClient, 'patch').mockResolvedValueOnce({
      data: {
        data: {
          deployment: { id: 'd1', version: 'v1.0.0', status: 'failed' },
        },
      },
    });

    renderWithProviders(<DeploymentsPage />);

    await screen.findByText('v1.0.0');
    await user.click(screen.getByRole('button', { name: /advance status/i }));

    await user.selectOptions(screen.getByLabelText(/target status/i), 'failed');
    await user.click(screen.getByRole('button', { name: /confirm transition/i }));

    expect(
      await screen.findByText(/failure reason must be at least 3 characters/i)
    ).toBeInTheDocument();
    expect(patchSpy).not.toHaveBeenCalled();

    await user.type(
      screen.getByLabelText(/failure reason/i),
      'Readiness probe failed on startup'
    );
    await user.click(screen.getByRole('button', { name: /confirm transition/i }));

    await waitFor(() => {
      expect(patchSpy).toHaveBeenCalledWith('/deployments/d1/status', {
        status: 'failed',
        failureReason: 'Readiness probe failed on startup',
      });
    });
  });

  it('renders chronological incident updates and posts a new timeline update', async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, 'get').mockImplementation((url) => {
      if (url === '/auth/me') {
        return Promise.resolve({
          data: { data: { user: { id: 'u1', name: 'Ananya', email: 'a@opspulse.dev' } } },
        });
      }
      if (url === '/incidents/inc1') {
        return Promise.resolve({
          data: {
            data: {
              incident: {
                id: 'inc1',
                serviceId: 's1',
                service: { id: 's1', name: 'orders-api' },
                title: 'Gateway 502 spike',
                description: 'Elevated upstream errors.',
                severity: 'SEV1',
                status: 'investigating',
                startedAt: new Date().toISOString(),
                resolvedAt: null,
                updates: [
                  {
                    id: 'u-1',
                    message: 'Incident opened',
                    status: 'open',
                    createdAt: new Date().toISOString(),
                    author: { name: 'Ananya' },
                  },
                ],
              },
            },
          },
        });
      }
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });

    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: {
        data: {
          update: {
            id: 'u-2',
            message: 'Restarted unhealthy pod replica.',
            status: null,
            createdAt: new Date().toISOString(),
          },
          incident: {
            id: 'inc1',
            serviceId: 's1',
            service: { id: 's1', name: 'orders-api' },
            title: 'Gateway 502 spike',
            description: 'Elevated upstream errors.',
            severity: 'SEV1',
            status: 'investigating',
            startedAt: new Date().toISOString(),
            resolvedAt: null,
            updates: [
              {
                id: 'u-1',
                message: 'Incident opened',
                status: 'open',
                createdAt: new Date().toISOString(),
                author: { name: 'Ananya' },
              },
              {
                id: 'u-2',
                message: 'Restarted unhealthy pod replica.',
                status: null,
                createdAt: new Date().toISOString(),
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
      { initialEntries: ['/incidents/inc1'] }
    );

    expect(await screen.findByText('Incident opened')).toBeInTheDocument();

    await user.type(
      screen.getByLabelText(/update message/i),
      'Restarted unhealthy pod replica.'
    );
    await user.click(screen.getByRole('button', { name: /post update/i }));

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith('/incidents/inc1/updates', {
        message: 'Restarted unhealthy pod replica.',
      });
    });

    expect(
      await screen.findByText('Restarted unhealthy pod replica.')
    ).toBeInTheDocument();
  });
});
