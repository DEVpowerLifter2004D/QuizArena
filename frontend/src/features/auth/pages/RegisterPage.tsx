import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { normalizeApiError } from '@/shared/api/apiError';
import { authApi } from '../api/auth.api';
import { AuthFeedback } from '../components/AuthFeedback';
import { AuthField } from '../components/AuthField';
import { AuthSubmitButton } from '../components/AuthSubmitButton';
import { PasswordChecklist } from '../components/PasswordChecklist';
import { PasswordInput } from '../components/PasswordInput';
import {
  formatCountdown,
  useCountdown,
} from '../hooks/useCountdown';
import {
  clearFieldError,
  getFirstErrorField,
  OTP_LENGTH,
  RESEND_COOLDOWN_SECONDS,
  validateRegisterDetails,
  validateRegisterEmailStep,
} from '../validation/authValidation';
import type { FieldErrors } from '../validation/authValidation';

type RegisterStep = 'email' | 'details';

export function RegisterPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { remaining, start, stop } = useCountdown();

  const [step, setStep] = useState<RegisterStep>('email');
  const [email, setEmail] = useState('');
  const [verifiedEmail, setVerifiedEmail] = useState('');
  const [username, setUsername] = useState('');
  const [verificationCode, setVerificationCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState('');
  const [info, setInfo] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (step === 'details') {
      document.getElementById('register-username')?.focus();
    }
  }, [step]);

  const applyServerFieldErrors = (message: string, serverErrors: FieldErrors) => {
    const mapped: FieldErrors = {};
    const knownFields = [
      'username',
      'verificationCode',
      'password',
      'confirmPassword',
    ] as const;

    for (const field of knownFields) {
      if (serverErrors[field]) mapped[field] = serverErrors[field];
    }

    // The service throws a plain message for an invalid / expired OTP, which
    // arrives in `error` rather than the ProblemDetails `errors` map.
    if (
      !mapped.verificationCode &&
      /verification code|\botp\b/i.test(message) &&
      /invalid|expired|incorrect|wrong/i.test(message)
    ) {
      mapped.verificationCode = message;
    }

    if (Object.keys(mapped).length > 0) {
      setErrors((previous) => ({ ...previous, ...mapped }));
      const firstMapped = Object.keys(mapped)[0];
      document.getElementById(`register-${firstMapped}`)?.focus();
    }

    const emailMessage = serverErrors.email;
    if (emailMessage) {
      setFormError(emailMessage);
    } else if (Object.keys(mapped).length === 0) {
      setFormError(message);
    }
  };

  const handleSendCode = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSending) return;

    const nextErrors = validateRegisterEmailStep(email);
    setErrors(nextErrors);
    setFormError('');
    setInfo('');

    if (Object.keys(nextErrors).length > 0) {
      document.getElementById('register-email')?.focus();
      return;
    }

    const target = email.trim();
    setIsSending(true);
    try {
      await authApi.sendVerification({ email: target });
      setVerifiedEmail(target);
      setInfo(t('We sent a 6-digit code to {{email}}. It expires in 10 minutes.', { email: target }));
      setStep('details');
      start(RESEND_COOLDOWN_SECONDS);
    } catch (error) {
      const normalized = normalizeApiError(error);
      if (normalized.fieldErrors.email) {
        setErrors({ email: normalized.fieldErrors.email });
      } else {
        setFormError(normalized.message);
      }
    } finally {
      setIsSending(false);
    }
  };

  const handleResendCode = async () => {
    if (isSending || remaining > 0 || !verifiedEmail) return;

    setIsSending(true);
    setFormError('');
    try {
      await authApi.sendVerification({ email: verifiedEmail });
      setInfo(t('A new code is on its way to {{email}}.', { email: verifiedEmail }));
      setErrors({});
      start(RESEND_COOLDOWN_SECONDS);
    } catch (error) {
      setFormError(normalizeApiError(error).message);
    } finally {
      setIsSending(false);
    }
  };

  const handleRegister = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    const values = {
      username: username.trim(),
      email: verifiedEmail,
      verificationCode: verificationCode.trim(),
      password,
      confirmPassword,
    };

    const nextErrors = validateRegisterDetails(values);
    setErrors(nextErrors);
    setFormError('');
    setInfo('');

    if (Object.keys(nextErrors).length > 0) {
      const firstField = getFirstErrorField(nextErrors);
      if (firstField) {
        document.getElementById(`register-${firstField}`)?.focus();
      }
      return;
    }

    setIsSubmitting(true);
    try {
      await authApi.register(values);
      navigate('/login', {
        replace: true,
        state: { registered: true, username: values.username },
      });
    } catch (error) {
      const normalized = normalizeApiError(error);
      if (normalized.status !== null && normalized.status >= 500) {
        // The backend service reports business-rule failures (duplicate
        // username/email, invalid OTP) as unhandled exceptions, so they arrive
        // as a generic 500. Guide the user without inventing a server detail.
        setFormError(
          t('We could not create your account. The username or email may already be in use, or the verification code may have expired. Request a new code and try again.'),
        );
        return;
      }
      applyServerFieldErrors(normalized.message, normalized.fieldErrors);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleChangeEmail = () => {
    setStep('email');
    setErrors({});
    setFormError('');
    setInfo('');
    setVerificationCode('');
    stop();
  };

  const isEmailStep = step === 'email';

  return (
    <>
      <div className="auth-card-head">
        <p className="auth-eyebrow">
          {isEmailStep ? t('Create account · step 1 of 2') : t('Verify & finish · step 2 of 2')}
        </p>
        <h1 className="auth-title">{t('Start your adventure!')}</h1>
        <p className="auth-subtitle">
          {isEmailStep
            ? t('Create your account and begin your learning journey. First, verify your email.')
            : t('Your code is in your inbox. Finish the details below to claim your username.')}
        </p>
      </div>

      {formError ? (
        <AuthFeedback tone="error">{formError}</AuthFeedback>
      ) : null}

      {info ? <AuthFeedback tone="info">{info}</AuthFeedback> : null}

      {isEmailStep ? (
        <div className="auth-step" key="email-step">
          <form className="auth-form" onSubmit={handleSendCode} noValidate>
            <AuthField
              id="register-email"
              label={t('Gmail address')}
              type="email"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                setErrors((previous) => clearFieldError(previous, 'email'));
              }}
              error={errors.email}
              hint={t('Gmail addresses only. We will send a 6-digit code that expires in 10 minutes.')}
              autoComplete="email"
              inputMode="email"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={50}
              required
              placeholder="player@gmail.com"
            />

            <AuthSubmitButton
              isSubmitting={isSending}
              loadingLabel={t('Sending code…')}
            >
              {t('Send verification code')}
            </AuthSubmitButton>
          </form>

          <p className="auth-switch">
            {t('Already have an account?')} <Link to="/login">{t('Sign in')}</Link>
          </p>
        </div>
      ) : (
        <div className="auth-step" key="details-step">
          <div className="auth-email-chip">
            <span>
              {t('Code sent to')} <strong>{verifiedEmail}</strong>
            </span>
            <button
              type="button"
              className="auth-text-button"
              onClick={handleChangeEmail}
            >
              {t('Change')}
            </button>
          </div>

          <form className="auth-form" onSubmit={handleRegister} noValidate>
            <AuthField
              id="register-username"
              label={t('Username')}
              value={username}
              onChange={(event) => {
                setUsername(event.target.value);
                setErrors((previous) => clearFieldError(previous, 'username'));
              }}
              error={errors.username}
              hint={t('3–50 characters. Letters, numbers and underscores only.')}
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={50}
              required
              placeholder="your_username"
            />

            <AuthField
              id="register-verificationCode"
              label={t('Verification code')}
              value={verificationCode}
              onChange={(event) => {
                setVerificationCode(
                  event.target.value.replace(/\D/g, '').slice(0, OTP_LENGTH),
                );
                setErrors((previous) =>
                  clearFieldError(previous, 'verificationCode'),
                );
              }}
              error={errors.verificationCode}
              inputClassName="auth-input--code"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={OTP_LENGTH}
              required
              placeholder="000000"
            />

            <div className="auth-code-meta">
              <span className="auth-hint">
                {t('Check your inbox and spam folder. Codes expire after 10 minutes.')}
              </span>
              {remaining > 0 ? (
                <span className="auth-hint" aria-live="off">
                  {t('Resend in {{time}}', { time: formatCountdown(remaining) })}
                </span>
              ) : (
                <button
                  type="button"
                  className="auth-text-button"
                  onClick={handleResendCode}
                  disabled={isSending || isSubmitting}
                >
                  {isSending ? t('Sending…') : t('Resend code')}
                </button>
              )}
            </div>

            <PasswordInput
              id="register-password"
              label={t('Password')}
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                setErrors((previous) => clearFieldError(previous, 'password'));
              }}
              error={errors.password}
              autoComplete="new-password"
              required
              placeholder={t('Create a password')}
            />
            <PasswordChecklist password={password} />

            <PasswordInput
              id="register-confirmPassword"
              label={t('Confirm password')}
              value={confirmPassword}
              onChange={(event) => {
                setConfirmPassword(event.target.value);
                setErrors((previous) =>
                  clearFieldError(previous, 'confirmPassword'),
                );
              }}
              error={errors.confirmPassword}
              autoComplete="new-password"
              required
              placeholder={t('Repeat your password')}
            />

            <AuthSubmitButton
              isSubmitting={isSubmitting}
              loadingLabel={t('Creating account…')}
            >
              {t('Create account')}
            </AuthSubmitButton>
          </form>

          <p className="auth-switch">
            {t('Already have an account?')} <Link to="/login">{t('Sign in')}</Link>
          </p>
        </div>
      )}
    </>
  );
}
