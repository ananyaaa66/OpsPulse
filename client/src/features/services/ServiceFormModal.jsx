import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  SERVICE_ENVIRONMENTS,
  SERVICE_OPERATIONAL_STATUSES,
  serviceFormSchema,
} from './serviceSchemas';
import { useCreateService, useUpdateService } from './useServices';
import { useAuth } from '../../hooks/useAuth';
import { ModalDialog } from '../../components/ui/ModalDialog';
import { Button } from '../../components/ui/Button';
import { FormField, Input, Select, Textarea } from '../../components/ui/FormField';
import { getErrorMessage } from '../../lib/utils';

export function ServiceFormModal({ isOpen, onClose, service = null, onSuccess }) {
  const { user } = useAuth();
  const isEditing = Boolean(service);
  const createMutation = useCreateService();
  const updateMutation = useUpdateService();
  const [serverError, setServerError] = useState(null);
  const wasOpenRef = useRef(false);
  const lastServiceIdRef = useRef(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(serviceFormSchema),
    defaultValues: {
      name: '',
      description: '',
      environment: 'production',
      operationalStatus: 'operational',
      owner: user?.name || '',
      repositoryUrl: '',
    },
  });

  useEffect(() => {
    const currentServiceId = service?.id || null;
    if (isOpen && (!wasOpenRef.current || lastServiceIdRef.current !== currentServiceId)) {
      setServerError(null);
      reset({
        name: service?.name || '',
        description: service?.description || '',
        environment: service?.environment || 'production',
        operationalStatus: service?.operationalStatus || 'operational',
        owner: service?.owner || user?.name || '',
        repositoryUrl: service?.repositoryUrl || '',
      });
    }
    wasOpenRef.current = isOpen;
    lastServiceIdRef.current = currentServiceId;
  }, [isOpen, service, user?.name, reset]);

  async function onSubmit(values) {
    setServerError(null);
    try {
      let saved;
      if (isEditing) {
        saved = await updateMutation.mutateAsync({ id: service.id, data: values });
      } else {
        saved = await createMutation.mutateAsync(values);
      }
      if (typeof onSuccess === 'function') {
        onSuccess(saved, isEditing ? 'updated' : 'created');
      }
      onClose();
    } catch (error) {
      setServerError(getErrorMessage(error, 'Failed to save service'));
    }
  }

  return (
    <ModalDialog
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? `Edit ${service.name}` : 'Register Service'}
      description="Track service health, ownership, and deployment environment."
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

        <FormField label="Service Name" htmlFor="service-name" error={errors.name?.message} required>
          <Input
            id="service-name"
            placeholder="payments-api"
            hasError={Boolean(errors.name)}
            {...register('name')}
          />
        </FormField>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            label="Environment"
            htmlFor="service-env"
            error={errors.environment?.message}
            required
          >
            <Select id="service-env" {...register('environment')}>
              {SERVICE_ENVIRONMENTS.map((env) => (
                <option key={env} value={env}>
                  {env}
                </option>
              ))}
            </Select>
          </FormField>

          <FormField
            label="Operational Status"
            htmlFor="service-status"
            error={errors.operationalStatus?.message}
            required
          >
            <Select id="service-status" {...register('operationalStatus')}>
              {SERVICE_OPERATIONAL_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </Select>
          </FormField>
        </div>

        <FormField label="Owner / Team" htmlFor="service-owner" error={errors.owner?.message} required>
          <Input
            id="service-owner"
            placeholder="Checkout Squad"
            hasError={Boolean(errors.owner)}
            {...register('owner')}
          />
        </FormField>

        <FormField
          label="Repository URL"
          htmlFor="service-repo"
          error={errors.repositoryUrl?.message}
        >
          <Input
            id="service-repo"
            type="url"
            placeholder="https://github.com/org/payments-api"
            hasError={Boolean(errors.repositoryUrl)}
            {...register('repositoryUrl')}
          />
        </FormField>

        <FormField
          label="Description"
          htmlFor="service-desc"
          error={errors.description?.message}
        >
          <Textarea
            id="service-desc"
            placeholder="Handles card authorizations and webhook processing."
            hasError={Boolean(errors.description)}
            {...register('description')}
          />
        </FormField>

        <div className="flex justify-end gap-3 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isSubmitting}>
            {isEditing ? 'Save Changes' : 'Create Service'}
          </Button>
        </div>
      </form>
    </ModalDialog>
  );
}
