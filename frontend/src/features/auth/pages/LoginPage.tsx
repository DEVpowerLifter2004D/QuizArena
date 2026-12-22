import { useState } from 'react';
import type { FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { getSafeRedirect } from '@/shared/auth/safeRedirect';
import { POST_AUTH_REDIRECT } from '../data/authDestination';
import { AuthFeedback } from '../components/AuthFeedback';
import { AuthField } from '../components/AuthField';
import { AuthSubmitButton } from '../components/AuthSubmitButton';
import { PasswordInput } from '../components/PasswordInput';
import { SocialLoginButtons } from '../components/SocialLoginButtons';
import { useAppDispatch } from '../store/hooks';
import { loginThunk } from '../store/authSlice';
import {
  clearFieldError,
  getFirstErrorField,
  validateLoginForm,
} from '../validation/authValidation';
import type { FieldErrors } from '../validation/authValidation';

interface LoginLocationState {
  registered?: boolean;
  resetSuccess?: boolean;
  username?: string;
  from?: string;
}

function readLoginState(value: unknown): LoginLocationState {
  if (typeof value !== 'object' || value === null) return {};
  const record = value as Record<string, unknown>;
  return {
    registered: record.registered === true,
    resetSuccess: record.resetSuccess === true,
    username: typeof record.username === 'string' ? record.username : undefined,
    from: typeof record.from === 'string' ? record.from : undefined,
  };
}

export function LoginPage() {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const navState = readLoginState(location.state);

  const [username, setUsername] = useState(navState.username ?? '');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    const nextErrors = validateLoginForm({ username, password });
    setErrors(nextErrors);
    setFormError('');

    if (Object.keys(nextErrors).length > 0) {
      const firstField = getFirstErrorField(nextErrors);
      if (firstField) document.getElementById(`login-${firstField}`)?.focus();
      return;
    }

    setIsSubmitting(true);
    try {
      await dispatch(
        loginThunk({ username: username.trim(), password }),
      ).unwrap();
      navigate(getSafeRedirect(navState.from, POST_AUTH_REDIRECT), { replace: true });
    } catch (error) {
      setFormError(
        typeof error === 'string'
          ? error
          : t('We could not sign you in. Please try again.'),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <div className="auth-card-head">
        <p className="auth-eyebrow">{t('Player sign-in')}</p>
        <h1 className="auth-title">{t('Welcome back!')}</h1>
        <p className="auth-subtitle">{t('Sign in to continue your run.')}</p>
      </div>

      {navState.registered ? (
        <AuthFeedback tone="success">
          {t('Account created. Sign in with your new username to enter the arena.')}
        </AuthFeedback>
      ) : null}

      {navState.resetSuccess ? (
        <AuthFeedback tone="success">
          {t('Password updated. Sign in with your new password.')}
        </AuthFeedback>
      ) : null}

      {formError ? (
        <AuthFeedback tone="error">{formError}</AuthFeedback>
      ) : null}

      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <AuthField
          id="login-username"
          label={t('Username')}
          value={username}
          onChange={(event) => {
            setUsername(event.target.value);
            setErrors((previous) => clearFieldError(previous, 'username'));
          }}
          error={errors.username}
          hint={t('Use the username you registered with.')}
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={50}
          required
          placeholder="your_username"
        />

        <PasswordInput
          id="login-password"
          label={t('Password')}
          value={password}
          onChange={(event) => {
            setPassword(event.target.value);
            setErrors((previous) => clearFieldError(previous, 'password'));
          }}
          error={errors.password}
          autoComplete="current-password"
          required
          placeholder={t('Enter your password')}
          labelAction={
            <Link className="auth-inline-link" to="/forgot-password">
              {t('Forgot password?')}
            </Link>
          }
        />

        <AuthSubmitButton
          isSubmitting={isSubmitting}
          loadingLabel={t('Signing in…')}
        >
          {t('Sign In')}
        </AuthSubmitButton>
      </form>

      <SocialLoginButtons />

      <p className="auth-switch">
        {t('New here?')} <Link to="/register">{t('Sign up for free.')}</Link>
      </p>
    </>
  );
}
