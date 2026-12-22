import { useState } from 'react';
import type { FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { normalizeApiError } from '@/shared/api/apiError';
import { authApi } from '../api/auth.api';
import { AuthFeedback } from '../components/AuthFeedback';
import { AuthField } from '../components/AuthField';
import { AuthSubmitButton } from '../components/AuthSubmitButton';
import { formatCountdown, useCountdown } from '../hooks/useCountdown';
import {
  clearFieldError,
  RESEND_COOLDOWN_SECONDS,
  validateForgotPasswordForm,
} from '../validation/authValidation';
import type { FieldErrors } from '../validation/authValidation';

export function ForgotPasswordPage() {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [sentTo, setSentTo] = useState('');
  const { remaining, start, stop } = useCountdown();

  const requestReset = async (target: string) => {
    await authApi.forgotPassword({ email: target });
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    const nextErrors = validateForgotPasswordForm(email);
    setErrors(nextErrors);
    setFormError('');

    if (Object.keys(nextErrors).length > 0) {
      document.getElementById('forgot-email')?.focus();
      return;
    }

    const target = email.trim();
    setIsSubmitting(true);
    try {
      await requestReset(target);
      setSentTo(target);
      start(RESEND_COOLDOWN_SECONDS);
    } catch (error) {
      const normalized = normalizeApiError(error);
      if (normalized.fieldErrors.email) {
        setErrors({ email: normalized.fieldErrors.email });
        document.getElementById('forgot-email')?.focus();
      } else {
        setFormError(normalized.message);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (isSending || remaining > 0) return;

    setIsSending(true);
    setFormError('');
    try {
      await requestReset(sentTo);
      start(RESEND_COOLDOWN_SECONDS);
    } catch (error) {
      setFormError(normalizeApiError(error).message);
    } finally {
      setIsSending(false);
    }
  };

  const handleUseDifferentEmail = () => {
    setSentTo('');
    setFormError('');
    setErrors({});
    setEmail('');
    stop();
  };

  if (sentTo) {
    return (
      <>
        <div className="auth-card-head">
          <p className="auth-eyebrow">{t('Password recovery')}</p>
          <h1 className="auth-title">{t('Check your inbox.')}</h1>
          <p className="auth-subtitle">
            {t('Reset requests are private, so the response is the same whether or not the address is registered.')}
          </p>
        </div>

        {formError ? (
          <AuthFeedback tone="error">{formError}</AuthFeedback>
        ) : null}

        <AuthFeedback tone="success">
          {t('If an account exists for {{email}}, a reset link is on its way. The link expires in 1 hour.', { email: sentTo })}
        </AuthFeedback>

        <p className="auth-hint auth-sent-note">
          {t('Check your spam folder too. You can request another link below.')}
        </p>

        <div className="auth-actions">
          <button
            type="button"
            className="btn"
            onClick={handleResend}
            disabled={remaining > 0 || isSending}
          >
            {isSending
              ? t('Sending…')
              : remaining > 0
                ? t('Resend in {{time}}', { time: formatCountdown(remaining) })
                : t('Send another link')}
          </button>
          <Link className="btn s" to="/login">
            {t('Back to Sign In')}
          </Link>
        </div>

        <button
          type="button"
          className="auth-text-button auth-different-email"
          onClick={handleUseDifferentEmail}
        >
          {t('Use a different email')}
        </button>
      </>
    );
  }

  return (
    <>
      <div className="auth-card-head">
        <p className="auth-eyebrow">{t('Password recovery')}</p>
        <h1 className="auth-title">{t('Forgot your password?')}</h1>
        <p className="auth-subtitle">
          {t("No worries. Let's get you back into the arena.")}
        </p>
      </div>

      {formError ? (
        <AuthFeedback tone="error">{formError}</AuthFeedback>
      ) : null}

      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <AuthField
          id="forgot-email"
          label={t('Gmail address')}
          type="email"
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
            setErrors((previous) => clearFieldError(previous, 'email'));
          }}
          error={errors.email}
          hint={t('Enter the Gmail address you registered with. We will email you a reset link.')}
          autoComplete="email"
          inputMode="email"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={100}
          required
          placeholder="player@gmail.com"
        />

        <AuthSubmitButton
          isSubmitting={isSubmitting}
          loadingLabel={t('Sending reset link…')}
        >
          {t('Send reset link')}
        </AuthSubmitButton>
      </form>

      <p className="auth-switch">
        {t('Remembered it?')} <Link to="/login">{t('Back to Sign In')}</Link>
      </p>
    </>
  );
}
