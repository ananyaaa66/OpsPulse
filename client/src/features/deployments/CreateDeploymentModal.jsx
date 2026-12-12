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
  const { data: servicesData } = useServices({ limit: 50 }, { enabled: isOpen });
  const services = servicesData?.services || [];
  const [serverError, setServerError] = useState(null);
  const wasOpenRef = useRef(false);

  const {
    register,
    handleSubmit,
    reset,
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

  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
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
    if (!isOpen || services.length === 0) return;
    if (!getValues('serviceId')) {
      const fallback =
        services.find((s) => s.id === defaultServiceId) || services[0];
      if (fallback) {
        setValue('serviceId', fallback.id);
        setValue('environment', fallback.environment || 'production');
      }
    }
  }, [isOpen, services, defaultServiceId, getValues, setValue]);

  const serviceField = register('serviceId');

  function handleServiceChange(event) {
    serviceField.onChange(event);
    const matched = services.find((s) => s.id === event.target.value);
    if (matched?.environment) {
      setValue('environment', matched.environment);
    }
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

        <FormField
          label="Service"
          htmlFor="deploy-service"
          error={errors.serviceId?.message}
          required
        >
          <Select
            id="deploy-service"
            name={serviceField.name}
            ref={serviceField.ref}
            onBlur={serviceField.onBlur}
            onChange={handleServiceChange}
          >
            <option value="">Select a service...</option>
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
            <Select id="deploy-env" {...register('environment')}>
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
