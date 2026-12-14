import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { apiClient, ApiError, resolveApiBaseUrl } from '../lib/apiClient';
import App from '../App';
import { renderWithProviders } from './testUtils';

describe('Authentication, Axios Config & Protected Routes', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('configures Axios with withCredentials: true and /api default baseURL, normalizing /api suffix', () => {
    expect(apiClient.defaults.withCredentials).toBe(true);
    expect(apiClient.defaults.baseURL).toBe('/api');
    expect(resolveApiBaseUrl('')).toBe('/api');
    expect(resolveApiBaseUrl('https://opspulse-zvte.onrender.com')).toBe(
      'https://opspulse-zvte.onrender.com/api'
    );
    expect(resolveApiBaseUrl('https://opspulse-zvte.onrender.com/')).toBe(
      'https://opspulse-zvte.onrender.com/api'
    );
    expect(resolveApiBaseUrl('https://opspulse-zvte.onrender.com/api/')).toBe(
      'https://opspulse-zvte.onrender.com/api'
    );
  });

  it('redirects unauthenticated users from protected dashboard to /login', async () => {
    vi.spyOn(apiClient, 'get').mockRejectedValueOnce(
      new ApiError('Authentication required', 401, 'AUTH_REQUIRED')
    );

    renderWithProviders(<App />, { initialEntries: ['/'] });

    expect(
      await screen.findByRole('heading', { name: /sign in/i })
    ).toBeInTheDocument();
  });

  it('validates login form via Zod and logs in successfully against /api/auth/login', async () => {
    const user = userEvent.setup();
    const getSpy = vi.spyOn(apiClient, 'get').mockImplementation((url) => {
      if (url === '/auth/me') {
        return Promise.reject(
          new ApiError('Authentication required', 401, 'AUTH_REQUIRED')
        );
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
                successRate: null,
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
      data: {
        success: true,
        data: {
          user: { id: 'u1', name: 'Ananya Singh', email: 'ananya@opspulse.dev' },
        },
      },
    });

    renderWithProviders(<App />, { initialEntries: ['/login'] });

    await screen.findByRole('heading', { name: /sign in/i });

    // Submit empty form -> Zod errors displayed, no API call
    await user.click(screen.getByRole('button', { name: /sign in/i }));
    expect(await screen.findByText(/enter a valid email address/i)).toBeInTheDocument();
    expect(postSpy).not.toHaveBeenCalled();

    // Fill valid credentials -> submits and navigates to protected dashboard
    await user.type(screen.getByLabelText(/email/i), 'ananya@opspulse.dev');
    await user.type(screen.getByLabelText(/password/i), 'StrongPass123');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith('/auth/login', {
        email: 'ananya@opspulse.dev',
        password: 'StrongPass123',
      });
    });

    expect(
      await screen.findByRole('heading', { name: /operational dashboard/i })
    ).toBeInTheDocument();
    expect(getSpy).toHaveBeenCalledWith('/auth/me');
  });

  it('displays server conflict error when registering duplicate email', async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, 'get').mockRejectedValue(
      new ApiError('Authentication required', 401, 'AUTH_REQUIRED')
    );
    vi.spyOn(apiClient, 'post').mockRejectedValueOnce(
      new ApiError('An account with this email already exists', 409, 'EMAIL_EXISTS')
    );

    renderWithProviders(<App />, { initialEntries: ['/register'] });

    await screen.findByRole('heading', { name: /create account/i });

    await user.type(screen.getByLabelText(/full name/i), 'Ananya Singh');
    await user.type(screen.getByLabelText(/email/i), 'ananya@opspulse.dev');
    await user.type(screen.getByLabelText(/password/i), 'StrongPass123');
    await user.click(screen.getByRole('button', { name: /create workspace/i }));

    expect(
      await screen.findByText(/an account with this email already exists/i)
    ).toBeInTheDocument();
  });

  it('clears auth session and redirects to /login on logout even if network call fails', async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, 'get').mockImplementation((url) => {
      if (url === '/auth/me') {
        return Promise.resolve({
          data: { data: { user: { id: 'u1', name: 'Ananya', email: 'a@opspulse.dev' } } },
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

    vi.spyOn(apiClient, 'post').mockRejectedValueOnce(
      new ApiError('Network error', 0, 'NETWORK_ERROR')
    );

    renderWithProviders(<App />, { initialEntries: ['/'] });

    expect(
      await screen.findByRole('heading', { name: /operational dashboard/i })
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /sign out/i }));

    expect(
      await screen.findByRole('heading', { name: /sign in/i })
    ).toBeInTheDocument();
  });

  it('shows demo credential placeholders and fills them with Fill Demo button', async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, 'get').mockRejectedValueOnce(
      new ApiError('Authentication required', 401, 'AUTH_REQUIRED')
    );

    renderWithProviders(<App />, { initialEntries: ['/login'] });

    const emailInput = await screen.findByLabelText(/email/i);
    const passwordInput = screen.getByLabelText(/password/i);

    expect(emailInput).toHaveAttribute('placeholder', 'demoaccount@gmail.com');
    expect(passwordInput).toHaveAttribute('placeholder', 'demo123!');

    await user.click(screen.getByRole('button', { name: /fill demo/i }));

    expect(emailInput).toHaveValue('demoaccount@gmail.com');
    expect(passwordInput).toHaveValue('demo123!');
  });
});
