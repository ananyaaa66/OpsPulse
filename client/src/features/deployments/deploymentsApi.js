import { apiClient } from '../../lib/apiClient';

export async function fetchDeployments(params = {}) {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== '' && v !== undefined && v !== null)
  );
  const response = await apiClient.get('/deployments', { params: cleanParams });
  return {
    deployments: response.data.data.deployments,
    meta: response.data.meta,
  };
}

export async function fetchDeploymentById(id) {
  const response = await apiClient.get(`/deployments/${id}`);
  return response.data.data.deployment;
}

export async function createDeployment(payload) {
  const response = await apiClient.post('/deployments', payload);
  return response.data.data.deployment;
}

export async function transitionDeploymentStatus({ id, data }) {
  const response = await apiClient.patch(`/deployments/${id}/status`, data);
  return response.data.data.deployment;
}
