import { QueryClient } from '@tanstack/react-query';

const NON_RETRYABLE_STATUSES = new Set([400, 401, 403, 404, 409, 429]);

export function createQueryClient(options = {}) {
  const queryOverrides = options.defaultOptions?.queries ?? options.queries ?? {};
  const mutationOverrides =
    options.defaultOptions?.mutations ?? options.mutations ?? {};

  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 2 * 60 * 1000,
        gcTime: 10 * 60 * 1000,
        refetchOnWindowFocus: false,
        retry(failureCount, error) {
          if (error?.status && NON_RETRYABLE_STATUSES.has(error.status)) {
            return false;
          }
          return failureCount < 1;
        },
        ...queryOverrides,
      },
      mutations: {
        retry: false,
        ...mutationOverrides,
      },
    },
  });
}

export const queryClient = createQueryClient();
