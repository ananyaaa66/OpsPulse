import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { INCIDENT_SEVERITIES, createIncidentSchema } from './incidentSchemas';
import { useCreateIncident } from './useIncidents';
import { useServices } from '../services/useServices';
import { useDeployments } from '../deployments/useDeployments';
import { ModalDialog } from '../../components/ui/ModalDialog';
import { Button } from '../../components/ui/Button';
import { FormField, Input, Select, Textarea } from '../../components/ui/FormField';
import { getErrorMessage } from '../../lib/utils';

export function CreateIncidentModal({
  isOpen,
  onClose,
  defaultServiceId = '',
  onSuccess,
}) {
  const createMutation = useCreateIncident();
  const {
    data: servicesData,
    isLoading: servicesLoading,
    error: servicesError,
    refetch: refetchServices,
  } = useServices({ limit: 50 }, { enabled: isOpen });
  const services = servicesData?.services || [];
  const [serverError, setServerError] = useState(null);
  const wasOpenRef = useRef(false);
  const userSelectedServiceRef = useRef(false);

  const {
    register,
    handleSubmit,
    watch,
    getValues,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(createIncidentSchema),
    defaultValues: {
      serviceId: defaultServiceId,
      deploymentId: '',
      title: '',
      description: '',
      severity: 'SEV2',
    },
  });

  const selectedServiceId = watch('serviceId');

  const { data: deploymentsData } = useDeployments(
    { serviceId: selectedServiceId, limit: 20 },
    { enabled: isOpen && Boolean(selectedServiceId) }
  );
  const serviceDeployments = selectedServiceId ? deploymentsData?.deployments || [] : [];

  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      userSelectedServiceRef.current = false;
      setServerError(null);
      reset({
        serviceId: defaultServiceId || services[0]?.id || '',
        deploymentId: '',
        title: '',
        description: '',
        severity: 'SEV2',
      });
    }
    wasOpenRef.current = isOpen;
  }, [isOpen, defaultServiceId, services, reset]);

  useEffect(() => {
    if (!isOpen || services.length === 0 || userSelectedServiceRef.current) return;
    const currentId = getValues('serviceId');
    const preferred =
      services.find((s) => s.id === (currentId || defaultServiceId)) || services[0];
    if (preferred) {
      setValue('serviceId', preferred.id);
    }
  }, [isOpen, services, defaultServiceId, getValues, setValue]);

  const serviceField = register('serviceId');

  function handleServiceChange(event) {
    userSelectedServiceRef.current = true;
    serviceField.onChange(event);
    setValue('deploymentId', '');
  }

  async function onSubmit(values) {
    setServerError(null);
    const payload = {
      serviceId: values.serviceId,
      title: values.title,
      description: values.description,
      severity: values.severity,
    };
    if (values.deploymentId) {
      payload.deploymentId = values.deploymentId;
    }

    try {
      const created = await createMutation.mutateAsync(payload);
      if (typeof onSuccess === 'function') {
        onSuccess(created);
      }
      onClose();
    } catch (error) {
      setServerError(getErrorMessage(error, 'Failed to report incident'));
    }
  }

  return (
    <ModalDialog
      isOpen={isOpen}
      onClose={onClose}
      title="Report Incident"
      description="Log a production incident and start an auditable chronological timeline."
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {serverError && (
          <div
            role="alert"
            className="rounded-lg border border-rose-500/30 bg-rose-950/30 px-3 py-2 text-xs text-rose-300"
          >
            {serverError}
          </div>
        )}

        {servicesError && (
          <div
            role="alert"
            className="flex items-center justify-between gap-2 rounded-lg border border-rose-500/30 bg-rose-950/30 px-3 py-2 text-xs text-rose-300"
          >
            <span>{getErrorMessage(servicesError, 'Failed to load services')}</span>
            <Button type="button" size="sm" variant="secondary" onClick={() => refetchServices()}>
              Retry
            </Button>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            label="Affected Service"
            htmlFor="inc-service"
            error={errors.serviceId?.message}
            hint={servicesLoading ? 'Loading services...' : undefined}
            required
          >
            <Select
              id="inc-service"
              name={serviceField.name}
              ref={serviceField.ref}
              onBlur={serviceField.onBlur}
              onChange={handleServiceChange}
              value={selectedServiceId || ''}
              disabled={servicesLoading}
            >
              <option value="">
                {servicesLoading ? 'Loading services...' : 'Select a service...'}
              </option>
              {services.map((svc) => (
                <option key={svc.id} value={svc.id}>
                  {svc.name}
                </option>
              ))}
            </Select>
          </FormField>

          <FormField
            label="Severity"
            htmlFor="inc-severity"
            error={errors.severity?.message}
            required
          >
            <Select id="inc-severity" {...register('severity')}>
              {INCIDENT_SEVERITIES.map((sev) => (
                <option key={sev} value={sev}>
                  {sev}
                </option>
              ))}
            </Select>
          </FormField>
        </div>

        <FormField
          label="Related Deployment (Optional)"
          htmlFor="inc-deployment"
          error={errors.deploymentId?.message}
        >
          <Select
            id="inc-deployment"
            disabled={!selectedServiceId || serviceDeployments.length === 0}
            {...register('deploymentId')}
          >
            <option value="">None / Not linked to a deployment</option>
            {serviceDeployments.map((dep) => (
              <option key={dep.id} value={dep.id}>
                {dep.version} ({dep.environment} • {dep.status})
              </option>
            ))}
          </Select>
        </FormField>

        <FormField label="Incident Title" htmlFor="inc-title" error={errors.title?.message} required>
          <Input
            id="inc-title"
            placeholder="Checkout API 502 spike in us-east"
            hasError={Boolean(errors.title)}
            {...register('title')}
          />
        </FormField>

        <FormField
          label="Description"
          htmlFor="inc-description"
          error={errors.description?.message}
          required
        >
          <Textarea
            id="inc-description"
            rows={4}
            placeholder="Describe observed impact, error rates, and initial symptoms."
            hasError={Boolean(errors.description)}
            {...register('description')}
          />
        </FormField>

        <div className="flex justify-end gap-3 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            isLoading={isSubmitting}
            disabled={services.length === 0}
          >
            Open Incident
          </Button>
        </div>
      </form>
    </ModalDialog>
  );
}
