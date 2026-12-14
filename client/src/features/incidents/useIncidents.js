import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '../../lib/queryKeys';
import {
  addIncidentUpdate,
  createIncident,
  fetchIncidentById,
  fetchIncidents,
  transitionIncidentStatus,
  updateIncident,
} from './incidentsApi';

export function useIncidents(filters = {}, options = {}) {
  return useQuery({
    queryKey: queryKeys.incidents.list(filters),
    queryFn: () => fetchIncidents(filters),
    placeholderData: keepPreviousData,
    ...options,
  });
}

export function useIncident(id) {
  return useQuery({
    queryKey: queryKeys.incidents.detail(id),
    queryFn: () => fetchIncidentById(id),
    enabled: Boolean(id),
  });
}

export function useCreateIncident() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createIncident,
    onSuccess: (created) => {
      queryClient.setQueryData(queryKeys.incidents.detail(created.id), created);
      queryClient.invalidateQueries({ queryKey: queryKeys.incidents.lists() });
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
    },
  });
}

export function useUpdateIncident() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateIncident,
    onSuccess: (updated) => {
      queryClient.setQueryData(queryKeys.incidents.detail(updated.id), updated);
      queryClient.invalidateQueries({ queryKey: queryKeys.incidents.lists() });
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
    },
  });
}

export function useTransitionIncidentStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: transitionIncidentStatus,
    onSuccess: (updated) => {
      queryClient.setQueryData(queryKeys.incidents.detail(updated.id), updated);
      queryClient.invalidateQueries({ queryKey: queryKeys.incidents.lists() });
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
    },
  });
}

export function useAddIncidentUpdate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: addIncidentUpdate,
    onSuccess: ({ incident }) => {
      queryClient.setQueryData(queryKeys.incidents.detail(incident.id), incident);
      queryClient.invalidateQueries({ queryKey: queryKeys.incidents.lists() });
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
    },
  });
}
