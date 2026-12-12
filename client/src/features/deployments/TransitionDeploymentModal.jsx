import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ALLOWED_DEPLOYMENT_TRANSITIONS,
  transitionDeploymentSchema,
} from './deploymentSchemas';
import { useTransitionDeployment } from './useDeployments';
import { ModalDialog } from '../../components/ui/ModalDialog';
import { Button } from '../../components/ui/Button';
import { FormField, Select, Textarea } from '../../components/ui/FormField';
import { StatusBadge } from '../../components/ui/Badges';
import { getErrorMessage } from '../../lib/utils';

export function TransitionDeploymentModal({ deployment, onClose, onSuccess }) {
  const transitionMutation = useTransitionDeployment();
  const [serverError, setServerError] = useState(null);
  const wasOpenRef = useRef(false);
  const lastDeploymentIdRef = useRef(null);

  const allowedNext = deployment
    ? ALLOWED_DEPLOYMENT_TRANSITIONS[deployment.status] || []
    : [];

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(transitionDeploymentSchema),
    defaultValues: {
      status: allowedNext[0] || 'in_progress',
      failureReason: '',
      rollbackReason: '',
    },
  });

  useEffect(() => {
    const isOpen = Boolean(deployment);
    const currentId = deployment?.id || null;
    if (
      isOpen &&
      (!wasOpenRef.current || lastDeploymentIdRef.current !== currentId)
    ) {
      const nextOptions = ALLOWED_DEPLOYMENT_TRANSITIONS[deployment.status] || [];
      setServerError(null);
      reset({
        status: nextOptions[0] || deployment.status,
        failureReason: '',
        rollbackReason: '',
      });
    }
    wasOpenRef.current = isOpen;
    lastDeploymentIdRef.current = currentId;
  }, [deployment, reset]);

  const selectedStatus = watch('status');

  async function onSubmit(values) {
    if (!deployment) return;
    setServerError(null);

    const payload = { status: values.status };
    if (values.status === 'failed') {
      payload.failureReason = values.failureReason;
    } else if (values.status === 'rolled_back') {
      payload.rollbackReason = values.rollbackReason;
    }

    try {
      const updated = await transitionMutation.mutateAsync({
        id: deployment.id,
        data: payload,
      });
      if (typeof onSuccess === 'function') {
        onSuccess(updated);
      }
      onClose();
    } catch (error) {
      setServerError(getErrorMessage(error, 'Failed to transition deployment'));
    }
  }

  return (
    <ModalDialog
      isOpen={Boolean(deployment)}
      onClose={onClose}
      title={`Update Deployment ${deployment?.version || ''}`}
      description="Record a validated lifecycle state transition for this deployment."
    >
      {deployment && (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs">
            <span className="text-slate-400">Current status</span>
            <StatusBadge status={deployment.status} />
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
            label="Target Status"
            htmlFor="transition-status"
            error={errors.status?.message}
            required
          >
            <Select id="transition-status" {...register('status')}>
              {allowedNext.map((status) => (
                <option key={status} value={status}>
                  {status.replace(/_/g, ' ')}
                </option>
              ))}
            </Select>
          </FormField>

          {selectedStatus === 'failed' && (
            <FormField
              label="Failure Reason"
              htmlFor="deploy-failure-reason"
              error={errors.failureReason?.message}
              required
            >
              <Textarea
                id="deploy-failure-reason"
                placeholder="Describe why the deployment failed (e.g., health checks timed out)."
                hasError={Boolean(errors.failureReason)}
                {...register('failureReason')}
              />
            </FormField>
          )}

          {selectedStatus === 'rolled_back' && (
            <FormField
              label="Rollback Reason"
              htmlFor="deploy-rollback-reason"
              error={errors.rollbackReason?.message}
              required
            >
              <Textarea
                id="deploy-rollback-reason"
                placeholder="Explain why this version was rolled back."
                hasError={Boolean(errors.rollbackReason)}
                {...register('rollbackReason')}
              />
            </FormField>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant={
                selectedStatus === 'failed' || selectedStatus === 'rolled_back'
                  ? 'danger'
                  : 'primary'
              }
              isLoading={isSubmitting}
              disabled={allowedNext.length === 0}
            >
              Confirm Transition
            </Button>
          </div>
        </form>
      )}
    </ModalDialog>
  );
}
