import { apiClient } from '../../lib/apiClient';

export async function fetchServices(params = {}) {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== '' && v !== undefined && v !== null)
  );
  const response = await apiClient.get('/services', { params: cleanParams });
  return {
    services: response.data.data.services,
    meta: response.data.meta,
  };
}

export async function fetchServiceById(id) {
  const response = await apiClient.get(`/services/${id}`);
  return response.data.data.service;
}

export async function createService(payload) {
  const response = await apiClient.post('/services', payload);
  return response.data.data.service;
}

export async function updateService({ id, data }) {
  const response = await apiClient.patch(`/services/${id}`, data);
  return response.data.data.service;
}

export async function deleteService(id) {
  const response = await apiClient.delete(`/services/${id}`);
  return response.data.data;
}
