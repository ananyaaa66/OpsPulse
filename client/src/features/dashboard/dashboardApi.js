import { apiClient } from '../../lib/apiClient';

export async function fetchDashboardSummary(params = {}) {
  const response = await apiClient.get('/dashboard/summary', { params });
  return response.data.data;
}
