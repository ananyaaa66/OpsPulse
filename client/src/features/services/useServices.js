import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '../../lib/queryKeys';
import {
  createService,
  deleteService,
  fetchServiceById,
  fetchServices,
  updateService,
} from './servicesApi';

export function useServices(filters = {}, options = {}) {
  return useQuery({
    queryKey: queryKeys.services.list(filters),
    queryFn: () => fetchServices(filters),
    placeholderData: keepPreviousData,
    ...options,
  });
}

export function useService(id) {
  return useQuery({
    queryKey: queryKeys.services.detail(id),
    queryFn: () => fetchServiceById(id),
    enabled: Boolean(id),
  });
}

export function useCreateService() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createService,
    onSuccess: (created) => {
      queryClient.setQueryData(queryKeys.services.detail(created.id), created);
      queryClient.invalidateQueries({ queryKey: queryKeys.services.lists() });
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
    },
  });
}

export function useUpdateService() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateService,
    onSuccess: (updated) => {
      queryClient.setQueryData(queryKeys.services.detail(updated.id), updated);
      queryClient.invalidateQueries({ queryKey: queryKeys.services.lists() });
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.deployments.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.incidents.all });
    },
  });
}

export function useDeleteService() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteService,
    onSuccess: (_result, deletedId) => {
      queryClient.removeQueries({ queryKey: queryKeys.services.detail(deletedId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.services.lists() });
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
    },
  });
}
