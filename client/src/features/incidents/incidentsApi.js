import { apiClient } from '../../lib/apiClient';

export async function fetchIncidents(params = {}) {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== '' && v !== undefined && v !== null)
  );
  const response = await apiClient.get('/incidents', { params: cleanParams });
  return {
    incidents: response.data.data.incidents,
    meta: response.data.meta,
  };
}

export async function fetchIncidentById(id) {
  const response = await apiClient.get(`/incidents/${id}`);
  return response.data.data.incident;
}

export async function createIncident(payload) {
  const response = await apiClient.post('/incidents', payload);
  return response.data.data.incident;
}

export async function updateIncident({ id, data }) {
  const response = await apiClient.patch(`/incidents/${id}`, data);
  return response.data.data.incident;
}

export async function transitionIncidentStatus({ id, data }) {
  const response = await apiClient.patch(`/incidents/${id}/status`, data);
  return response.data.data.incident;
}

export async function addIncidentUpdate({ id, data }) {
  const response = await apiClient.post(`/incidents/${id}/updates`, data);
  return response.data.data;
}
