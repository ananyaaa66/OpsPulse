import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { DEPLOYMENT_ENVIRONMENTS, createDeploymentSchema } from './deploymentSchemas';
import { useCreateDeployment } from './useDeployments';
import { useServices } from '../services/useServices';
import { ModalDialog } from '../../components/ui/ModalDialog';
import { Button } from '../../components/ui/Button';
import { FormField, Input, Select, Textarea } from '../../components/ui/FormField';
import { getErrorMessage } from '../../lib/utils';

export function CreateDeploymentModal({
  isOpen,
  onClose,
  defaultServiceId = '',
  onSuccess,
}) {
  const createMutation = useCreateDeployment();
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
  const userSelectedEnvRef = useRef(false);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    getValues,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(createDeploymentSchema),
    defaultValues: {
      serviceId: defaultServiceId,
      version: '',
      environment: 'production',
      releaseNotes: '',
    },
  });

  const selectedServiceId = watch('serviceId');

  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      userSelectedServiceRef.current = false;
      userSelectedEnvRef.current = false;
      const initialService =
        services.find((s) => s.id === defaultServiceId) || services[0] || null;
      setServerError(null);
      reset({
        serviceId: initialService?.id || defaultServiceId || '',
        version: '',
        environment: initialService?.environment || 'production',
        releaseNotes: '',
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
      if (!userSelectedEnvRef.current && preferred.environment) {
        setValue('environment', preferred.environment);
      }
    }
  }, [isOpen, services, defaultServiceId, getValues, setValue]);

  const serviceField = register('serviceId');
  const environmentField = register('environment');

  function handleServiceChange(event) {
    userSelectedServiceRef.current = true;
    serviceField.onChange(event);
    const matched = services.find((s) => s.id === event.target.value);
    if (matched?.environment) {
      setValue('environment', matched.environment);
    }
  }

  function handleEnvironmentChange(event) {
    userSelectedEnvRef.current = true;
    environmentField.onChange(event);
  }

  async function onSubmit(values) {
    setServerError(null);
    try {
      const created = await createMutation.mutateAsync(values);
      if (typeof onSuccess === 'function') {
        onSuccess(created);
      }
      onClose();
    } catch (error) {
      setServerError(getErrorMessage(error, 'Failed to create deployment'));
    }
  }

  return (
    <ModalDialog
      isOpen={isOpen}
      onClose={onClose}
      title="Plan New Deployment"
      description="Records a planned deployment entry (status: pending) in OpsPulse. Does not trigger cloud execution."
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

        <FormField
          label="Service"
          htmlFor="deploy-service"
          error={errors.serviceId?.message}
          hint={servicesLoading ? 'Loading services...' : undefined}
          required
        >
          <Select
            id="deploy-service"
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
                {svc.name} ({svc.environment})
              </option>
            ))}
          </Select>
        </FormField>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            label="Version / Tag"
            htmlFor="deploy-version"
            error={errors.version?.message}
            required
          >
            <Input
              id="deploy-version"
              placeholder="v2.4.0"
              hasError={Boolean(errors.version)}
              {...register('version')}
            />
          </FormField>

          <FormField
            label="Environment"
            htmlFor="deploy-env"
            error={errors.environment?.message}
            required
          >
            <Select
              id="deploy-env"
              name={environmentField.name}
              ref={environmentField.ref}
              onBlur={environmentField.onBlur}
              onChange={handleEnvironmentChange}
            >
              {DEPLOYMENT_ENVIRONMENTS.map((env) => (
                <option key={env} value={env}>
                  {env}
                </option>
              ))}
            </Select>
          </FormField>
        </div>

        <FormField
          label="Release Notes"
          htmlFor="deploy-notes"
          error={errors.releaseNotes?.message}
        >
          <Textarea
            id="deploy-notes"
            placeholder="Summarize changes, migrations, or verification steps for this release."
            hasError={Boolean(errors.releaseNotes)}
            {...register('releaseNotes')}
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
            Plan Deployment
          </Button>
        </div>
      </form>
    </ModalDialog>
  );
}
