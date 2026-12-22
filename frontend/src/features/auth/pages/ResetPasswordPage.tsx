import { useState } from 'react';
import type { FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import { normalizeApiError } from '@/shared/api/apiError';
import { authApi } from '../api/auth.api';
import { AuthFeedback } from '../components/AuthFeedback';
import { AuthSubmitButton } from '../components/AuthSubmitButton';
import { PasswordChecklist } from '../components/PasswordChecklist';
import { PasswordInput } from '../components/PasswordInput';
import {
  clearFieldError,
  getFirstErrorField,
  validateResetPasswordForm,
} from '../validation/authValidation';
import type { FieldErrors } from '../validation/authValidation';

function SuccessMark() {
  return (
    <span className="auth-success-mark" aria-hidden="true">
      <svg viewBox="0 0 24 24" width="30" height="30">
        <path
          d="m5 12.5 4.3 4.3L19 7"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

export function ResetPasswordPage() {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const [token] = useState(() => searchParams.get('token')?.trim() ?? '');

  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [isInvalidLink, setIsInvalidLink] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    const nextErrors = validateResetPasswordForm({
      newPassword,
      confirmNewPassword,
    });
    setErrors(nextErrors);
    setFormError('');

    if (Object.keys(nextErrors).length > 0) {
      const firstField = getFirstErrorField(nextErrors);
      if (firstField) {
        document.getElementById(`reset-${firstField}`)?.focus();
      }
      return;
    }

    setIsSubmitting(true);
    try {
      await authApi.resetPasswordWithToken({
        token,
        newPassword,
        confirmNewPassword,
      });
      setIsSuccess(true);
      setSearchParams({}, { replace: true });
    } catch (error) {
      const normalized = normalizeApiError(error);
      const message = normalized.message;
      const serverPassword =
        normalized.fieldErrors.newPassword ?? normalized.fieldErrors.password;
      const serverConfirm = normalized.fieldErrors.confirmNewPassword;
      const isInvalidResetLink =
        (normalized.status === 400 &&
          /reset link|invalid|expired/i.test(message)) ||
        // The backend throws plain exceptions for a bad/used token, which its
        // error handler converts to a generic 500. This endpoint's only
        // business failure is an unusable token.
        (normalized.status !== null && normalized.status >= 500);

      if (serverPassword || serverConfirm) {
        setErrors((previous) => ({
          ...previous,
          ...(serverPassword ? { newPassword: serverPassword } : {}),
          ...(serverConfirm ? { confirmNewPassword: serverConfirm } : {}),
        }));
        document
          .getElementById(
            serverPassword ? 'reset-newPassword' : 'reset-confirmNewPassword',
          )
          ?.focus();
      } else if (isInvalidResetLink) {
        setIsInvalidLink(true);
        setFormError(
          t('This reset link is invalid or has expired. Request a new one and try again.'),
        );
      } else {
        setFormError(message);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!token || isInvalidLink) {
    return (
      <>
        <div className="auth-card-head">
          <p className="auth-eyebrow">{t('Password recovery')}</p>
          <h1 className="auth-title">
            {isInvalidLink ? t('That link has expired.') : t("This link can't open.")}
          </h1>
          <p className="auth-subtitle">
            {t('Reset links are single-use and expire 1 hour after they are sent.')}
          </p>
        </div>

        <AuthFeedback tone="error">
          {formError ||
            t('The reset link is missing its token. Request a fresh link and try again.')}
        </AuthFeedback>

        <div className="auth-actions">
          <Link className="btn" to="/forgot-password">
            {t('Request a new link')}
          </Link>
          <Link className="btn s" to="/login">
            {t('Back to Sign In')}
          </Link>
        </div>
      </>
    );
  }

  if (isSuccess) {
    return (
      <div className="auth-success">
        <SuccessMark />
        <div className="auth-card-head">
          <p className="auth-eyebrow">{t('All set')}</p>
          <h1 className="auth-title">{t('Password reset!')}</h1>
          <p className="auth-subtitle">
            {t('Your new password is ready. Sign in to get back into the arena.')}
          </p>
        </div>
        <AuthFeedback tone="success">
          {t('The reset link has now been used. It cannot be reused.')}
        </AuthFeedback>
        <div className="auth-actions">
          <Link
            className="btn"
            to="/login"
            state={{ resetSuccess: true }}
          >
            {t('Sign In')}
          </Link>
          <Link className="btn s" to="/">
            {t('Back to Arena')}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="auth-card-head">
        <p className="auth-eyebrow">{t('Password recovery')}</p>
        <h1 className="auth-title">{t('Choose a new password.')}</h1>
        <p className="auth-subtitle">
          {t("Pick something strong. You're one step from your next run.")}
        </p>
      </div>

      {formError ? (
        <AuthFeedback tone="error">{formError}</AuthFeedback>
      ) : null}

      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <PasswordInput
          id="reset-newPassword"
          label={t('New password')}
          value={newPassword}
          onChange={(event) => {
            setNewPassword(event.target.value);
            setErrors((previous) => clearFieldError(previous, 'newPassword'));
          }}
          error={errors.newPassword}
          hint={t('At least 8 characters with an uppercase letter, a lowercase letter and a number.')}
          autoComplete="new-password"
          required
          placeholder={t('Create a new password')}
        />
        <PasswordChecklist password={newPassword} />

        <PasswordInput
          id="reset-confirmNewPassword"
          label={t('Confirm new password')}
          value={confirmNewPassword}
          onChange={(event) => {
            setConfirmNewPassword(event.target.value);
            setErrors((previous) =>
              clearFieldError(previous, 'confirmNewPassword'),
            );
          }}
          error={errors.confirmNewPassword}
          autoComplete="new-password"
          required
          placeholder={t('Repeat the new password')}
        />

        <AuthSubmitButton
          isSubmitting={isSubmitting}
          loadingLabel={t('Resetting password…')}
        >
          {t('Reset password')}
        </AuthSubmitButton>
      </form>

      <p className="auth-switch">
        {t('Remembered it?')} <Link to="/login">{t('Back to Sign In')}</Link>
      </p>
    </>
  );
}
