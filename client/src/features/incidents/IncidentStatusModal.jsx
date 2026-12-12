import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ALLOWED_INCIDENT_TRANSITIONS,
  transitionIncidentStatusSchema,
} from './incidentSchemas';
import { useTransitionIncidentStatus } from './useIncidents';
import { ModalDialog } from '../../components/ui/ModalDialog';
import { Button } from '../../components/ui/Button';
import { FormField, Select, Textarea } from '../../components/ui/FormField';
import { StatusBadge } from '../../components/ui/Badges';
import { getErrorMessage } from '../../lib/utils';

export function IncidentStatusModal({ incident, isOpen, onClose, onSuccess }) {
  const transitionMutation = useTransitionIncidentStatus();
  const [serverError, setServerError] = useState(null);
  const wasOpenRef = useRef(false);
  const lastIncidentIdRef = useRef(null);

  const allowedNext = incident
    ? ALLOWED_INCIDENT_TRANSITIONS[incident.status] || []
    : [];

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(transitionIncidentStatusSchema),
    defaultValues: {
      status: allowedNext[0] || 'investigating',
      message: '',
    },
  });

  useEffect(() => {
    const currentId = incident?.id || null;
    if (
      isOpen &&
      incident &&
      (!wasOpenRef.current || lastIncidentIdRef.current !== currentId)
    ) {
      const nextOptions = ALLOWED_INCIDENT_TRANSITIONS[incident.status] || [];
      setServerError(null);
      reset({
        status: nextOptions[0] || incident.status,
        message: '',
      });
    }
    wasOpenRef.current = isOpen;
    lastIncidentIdRef.current = currentId;
  }, [isOpen, incident, reset]);

  async function onSubmit(values) {
    if (!incident) return;
    setServerError(null);
    const payload = { status: values.status };
    if (values.message?.trim()) {
      payload.message = values.message.trim();
    }

    try {
      const updated = await transitionMutation.mutateAsync({
        id: incident.id,
        data: payload,
      });
      if (typeof onSuccess === 'function') {
        onSuccess(updated);
      }
      onClose();
    } catch (error) {
      setServerError(getErrorMessage(error, 'Failed to update status'));
    }
  }

  return (
    <ModalDialog
      isOpen={isOpen}
      onClose={onClose}
      title="Update Incident Status"
      description="Transition incident state while preserving full timeline history."
    >
      {incident && (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs">
            <span className="text-slate-400">Current status</span>
            <StatusBadge status={incident.status} />
          </div>

          {serverError && (
            <div
              role="alert"
              className="rounded-lg border border-rose-500/30 bg-rose-950/30 px-3 py-2 text-xs text-rose-300"
            >
              {serverError}
            </div>
          )}

          <FormField
            label="Next Status"
            htmlFor="inc-next-status"
            error={errors.status?.message}
            required
          >
            <Select id="inc-next-status" {...register('status')}>
              {allowedNext.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </Select>
          </FormField>

          <FormField
            label="Timeline Note (Optional)"
            htmlFor="inc-status-note"
            error={errors.message?.message}
            hint="Leave blank to record an automatic status-change entry."
          >
            <Textarea
              id="inc-status-note"
              placeholder="Mitigation applied; error rates normalizing."
              hasError={Boolean(errors.message)}
              {...register('message')}
            />
          </FormField>

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" isLoading={isSubmitting}>
              Save Status
            </Button>
          </div>
        </form>
      )}
    </ModalDialog>
  );
}
