import { render } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { createQueryClient } from '../lib/queryClient';
import { AuthProvider } from '../context/AuthContext';

export function renderWithProviders(
  ui,
  { initialEntries = ['/'], queryClient = createQueryClient({ defaultOptions: { queries: { retry: false } } }) } = {}
) {
  return {
    queryClient,
    ...render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={initialEntries}>
          <AuthProvider>{ui}</AuthProvider>
        </MemoryRouter>
      </QueryClientProvider>
    ),
  };
}
