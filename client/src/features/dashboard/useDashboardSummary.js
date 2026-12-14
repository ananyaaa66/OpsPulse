import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { queryKeys } from '../../lib/queryKeys';
import { fetchDashboardSummary } from './dashboardApi';

export function useDashboardSummary(params = { windowDays: 30, recentLimit: 5 }) {
  return useQuery({
    queryKey: queryKeys.dashboard.summary(params),
    queryFn: () => fetchDashboardSummary(params),
    placeholderData: keepPreviousData,
  });
}
