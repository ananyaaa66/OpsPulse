import { apiClient } from '../../lib/apiClient';

export async function fetchCurrentUser() {
  try {
    const response = await apiClient.get('/auth/me');
    return response.data?.data?.user ?? null;
  } catch (error) {
    if (error?.status === 401) {
      return null;
    }
    throw error;
  }
}

export async function registerUser(payload) {
  const response = await apiClient.post('/auth/register', payload);
  return response.data.data.user;
}

export async function loginUser(payload) {
  const response = await apiClient.post('/auth/login', payload);
  return response.data.data.user;
}

export async function logoutUser() {
  await apiClient.post('/auth/logout');
}
