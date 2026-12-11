import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useNavigate } from 'react-router-dom';
import { registerSchema } from './authSchemas';
import { useAuth } from '../../hooks/useAuth';
import { Button } from '../../components/ui/Button';
import { FormField, Input } from '../../components/ui/FormField';
import { getErrorMessage } from '../../lib/utils';

export function RegisterForm() {
  const { register: registerAccount } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: '', email: '', password: '' },
  });

  async function onSubmit(values) {
    setServerError(null);
    try {
      await registerAccount(values);
      navigate('/', { replace: true });
    } catch (error) {
      setServerError(getErrorMessage(error, 'Failed to create account'));
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      <div>
        <h2 className="text-lg font-semibold text-slate-100">Create account</h2>
        <p className="mt-1 text-xs text-slate-400">
          Set up your isolated OpsPulse engineering workspace.
        </p>
      </div>

      {serverError && (
        <div
          role="alert"
          className="rounded-lg border border-rose-500/30 bg-rose-950/30 px-3 py-2 text-xs text-rose-300"
        >
          {serverError}
        </div>
      )}

      <FormField label="Full Name" htmlFor="register-name" error={errors.name?.message} required>
        <Input
          id="register-name"
          type="text"
          autoComplete="name"
          placeholder="Ananya Singh"
          hasError={Boolean(errors.name)}
          {...register('name')}
        />
      </FormField>

      <FormField label="Email" htmlFor="register-email" error={errors.email?.message} required>
        <Input
          id="register-email"
          type="email"
          autoComplete="email"
          placeholder="ananya@company.com"
          hasError={Boolean(errors.email)}
          {...register('email')}
        />
      </FormField>

      <FormField
        label="Password"
        htmlFor="register-password"
        error={errors.password?.message}
        hint="At least 8 characters, including a letter and a number."
        required
      >
        <Input
          id="register-password"
          type="password"
          autoComplete="new-password"
          placeholder="Create a strong password"
          hasError={Boolean(errors.password)}
          {...register('password')}
        />
      </FormField>

      <Button type="submit" className="w-full" isLoading={isSubmitting}>
        Create workspace
      </Button>

      <p className="text-center text-xs text-slate-400">
        Already have an account?{' '}
        <Link to="/login" className="font-medium text-indigo-400 hover:text-indigo-300">
          Sign in
        </Link>
      </p>
    </form>
  );
}
