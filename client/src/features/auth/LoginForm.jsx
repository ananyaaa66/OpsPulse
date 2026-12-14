import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { loginSchema } from './authSchemas';
import { useAuth } from '../../hooks/useAuth';
import { Button } from '../../components/ui/Button';
import { FormField, Input } from '../../components/ui/FormField';
import { getErrorMessage } from '../../lib/utils';

export function LoginForm() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [serverError, setServerError] = useState(null);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  function handleFillDemo() {
    setServerError(null);
    setValue('email', 'demoaccount@gmail.com', { shouldValidate: true });
    setValue('password', 'demo123!', { shouldValidate: true });
  }

  const redirectTo = location.state?.from?.pathname || '/';

  async function onSubmit(values) {
    setServerError(null);
    try {
      await login(values);
      navigate(redirectTo, { replace: true });
    } catch (error) {
      setServerError(getErrorMessage(error, 'Failed to sign in'));
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      <div>
        <h2 className="text-lg font-semibold text-slate-100">Sign in</h2>
        <p className="mt-1 text-xs text-slate-400">
          Access your services, deployments, and incident timelines.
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

      <FormField label="Email" htmlFor="login-email" error={errors.email?.message} required>
        <Input
          id="login-email"
          type="email"
          autoComplete="email"
          placeholder="demoaccount@gmail.com"
          hasError={Boolean(errors.email)}
          {...register('email')}
        />
      </FormField>

      <FormField
        label="Password"
        htmlFor="login-password"
        error={errors.password?.message}
        required
      >
        <Input
          id="login-password"
          type="password"
          autoComplete="current-password"
          placeholder="demo123!"
          hasError={Boolean(errors.password)}
          {...register('password')}
        />
      </FormField>

      <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-900/70 px-3 py-2 text-xs">
        <div className="text-slate-400">
          <span className="font-medium text-slate-300">Demo:</span>{' '}
          <span className="font-mono text-slate-300">demoaccount@gmail.com</span>{' '}
          <span className="text-slate-500">/</span>{' '}
          <span className="font-mono text-slate-300">demo123!</span>
        </div>
        <button
          type="button"
          onClick={handleFillDemo}
          className="shrink-0 font-medium text-indigo-400 hover:text-indigo-300"
        >
          Fill Demo
        </button>
      </div>

      <Button type="submit" className="w-full" isLoading={isSubmitting}>
        Sign in
      </Button>

      <p className="text-center text-xs text-slate-400">
        Need an account?{' '}
        <Link to="/register" className="font-medium text-indigo-400 hover:text-indigo-300">
          Create one
        </Link>
      </p>
    </form>
  );
}
