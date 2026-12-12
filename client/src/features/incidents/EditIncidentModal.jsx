import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { INCIDENT_SEVERITIES, updateIncidentSchema } from './incidentSchemas';
import { useUpdateIncident } from './useIncidents';
import { ModalDialog } from '../../components/ui/ModalDialog';
import { Button } from '../../components/ui/Button';
import { FormField, Input, Select, Textarea } from '../../components/ui/FormField';
import { getErrorMessage } from '../../lib/utils';

export function EditIncidentModal({ incident, isOpen, onClose, onSuccess }) {
  const updateMutation = useUpdateIncident();
  const [serverError, setServerError] = useState(null);
  const wasOpenRef = useRef(false);
  const lastIncidentIdRef = useRef(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(updateIncidentSchema),
    defaultValues: {
      title: '',
      description: '',
      severity: 'SEV2',
    },
  });

  useEffect(() => {
    const currentId = incident?.id || null;
    if (
      isOpen &&
      incident &&
      (!wasOpenRef.current || lastIncidentIdRef.current !== currentId)
    ) {
      setServerError(null);
      reset({
        title: incident.title || '',
        description: incident.description || '',
        severity: incident.severity || 'SEV2',
      });
    }
    wasOpenRef.current = isOpen;
    lastIncidentIdRef.current = currentId;
  }, [isOpen, incident, reset]);

  async function onSubmit(values) {
    if (!incident) return;
    setServerError(null);
    try {
      const updated = await updateMutation.mutateAsync({
        id: incident.id,
        data: values,
      });
      if (typeof onSuccess === 'function') {
        onSuccess(updated);
      }
      onClose();
    } catch (error) {
      setServerError(getErrorMessage(error, 'Failed to update incident'));
    }
  }

  return (
    <ModalDialog
      isOpen={isOpen}
      onClose={onClose}
      title="Edit Incident Details"
      description="Update incident metadata. Severity changes automatically append to the timeline."
    >
      {incident && (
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
            label="Incident Title"
            htmlFor="edit-inc-title"
            error={errors.title?.message}
            required
          >
            <Input
              id="edit-inc-title"
              hasError={Boolean(errors.title)}
              {...register('title')}
            />
          </FormField>

          <FormField
            label="Severity"
            htmlFor="edit-inc-severity"
            error={errors.severity?.message}
            required
          >
            <Select id="edit-inc-severity" {...register('severity')}>
              {INCIDENT_SEVERITIES.map((sev) => (
                <option key={sev} value={sev}>
                  {sev}
                </option>
              ))}
            </Select>
          </FormField>

          <FormField
            label="Description"
            htmlFor="edit-inc-description"
            error={errors.description?.message}
            required
          >
            <Textarea
              id="edit-inc-description"
              rows={4}
              hasError={Boolean(errors.description)}
              {...register('description')}
            />
          </FormField>

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" isLoading={isSubmitting}>
              Save Changes
            </Button>
          </div>
        </form>
      )}
    </ModalDialog>
  );
}
