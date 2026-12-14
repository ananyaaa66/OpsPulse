import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '../../lib/queryKeys';
import {
  createDeployment,
  fetchDeploymentById,
  fetchDeployments,
  transitionDeploymentStatus,
} from './deploymentsApi';

export function useDeployments(filters = {}, options = {}) {
  return useQuery({
    queryKey: queryKeys.deployments.list(filters),
    queryFn: () => fetchDeployments(filters),
    placeholderData: keepPreviousData,
    ...options,
  });
}

export function useDeployment(id) {
  return useQuery({
    queryKey: queryKeys.deployments.detail(id),
    queryFn: () => fetchDeploymentById(id),
    enabled: Boolean(id),
  });
}

export function useCreateDeployment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createDeployment,
    onSuccess: (created) => {
      queryClient.setQueryData(queryKeys.deployments.detail(created.id), created);
      queryClient.invalidateQueries({ queryKey: queryKeys.deployments.lists() });
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
    },
  });
}

export function useTransitionDeployment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: transitionDeploymentStatus,
    onSuccess: (updated) => {
      queryClient.setQueryData(queryKeys.deployments.detail(updated.id), updated);
      queryClient.invalidateQueries({ queryKey: queryKeys.deployments.lists() });
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
    },
  });
}
