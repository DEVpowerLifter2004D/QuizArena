/* ── Authentication validation ──
   Mirrors the backend rules that the client can check ahead of time:
   - Username: 3–50 characters, letters / numbers / underscore
   - Email: valid address; Gmail-only for registration and recovery;
     registration is additionally capped at 50 characters by FluentValidation
   - Password: 8–100, one uppercase, one lowercase, one digit
   - OTP: exactly 6 digits
──────────────────────────────────────────────────────────────── */

import i18n from '@/i18n';

export type FieldErrors = Record<string, string>;

export const USERNAME_MIN_LENGTH = 3;
export const USERNAME_MAX_LENGTH = 50;
export const LOGIN_PASSWORD_MIN_LENGTH = 6;
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 100;
export const OTP_LENGTH = 6;
export const REGISTER_EMAIL_MAX_LENGTH = 50;
export const RECOVERY_EMAIL_MAX_LENGTH = 100;
export const RESEND_COOLDOWN_SECONDS = 60;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const GMAIL_PATTERN = /@gmail\.com$/;
const USERNAME_PATTERN = /^[a-zA-Z0-9_]+$/;
const PASSWORD_PATTERN = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/;
const OTP_PATTERN = /^\d{6}$/;

export interface LoginValues {
  username: string;
  password: string;
}

export interface RegisterDetailsValues {
  username: string;
  email: string;
  verificationCode: string;
  password: string;
  confirmPassword: string;
}

export interface ResetPasswordValues {
  newPassword: string;
  confirmNewPassword: string;
}

function required(value: string, message: string): string | null {
  return value.trim().length > 0 ? null : message;
}

export function validateEmail(
  value: string,
  options: { maxLength: number; gmailOnly: boolean },
): string | null {
  const email = value.trim();
  if (!email) return i18n.t('Email is required.');
  if (email.length > options.maxLength) {
    return i18n.t('auth.emailMax', { max: options.maxLength });
  }
  if (!EMAIL_PATTERN.test(email)) return i18n.t('Enter a valid email address.');
  if (options.gmailOnly && !GMAIL_PATTERN.test(email)) {
    return i18n.t('Use a Gmail address, for example player@gmail.com.');
  }
  return null;
}

export function validateLoginUsername(value: string): string | null {
  const username = value.trim();
  const empty = required(username, i18n.t('Username is required.'));
  if (empty) return empty;
  if (username.length > USERNAME_MAX_LENGTH) {
    return i18n.t('auth.usernameMax', { max: USERNAME_MAX_LENGTH });
  }
  return null;
}

export function validateLoginPassword(value: string): string | null {
  const empty = required(value, i18n.t('Password is required.'));
  if (empty) return empty;
  if (value.length < LOGIN_PASSWORD_MIN_LENGTH) {
    return i18n.t('auth.passwordMinLogin', { min: LOGIN_PASSWORD_MIN_LENGTH });
  }
  return null;
}

export function validateRegisterUsername(value: string): string | null {
  const username = value.trim();
  const empty = required(username, i18n.t('Username is required.'));
  if (empty) return empty;
  if (username.length < USERNAME_MIN_LENGTH) {
    return i18n.t('auth.usernameMin', { min: USERNAME_MIN_LENGTH });
  }
  if (username.length > USERNAME_MAX_LENGTH) {
    return i18n.t('auth.usernameMax', { max: USERNAME_MAX_LENGTH });
  }
  if (!USERNAME_PATTERN.test(username)) {
    return i18n.t('Use only letters, numbers and underscores.');
  }
  return null;
}

export function validateNewPassword(value: string): string | null {
  if (!value) return i18n.t('Password is required.');
  if (value.length < PASSWORD_MIN_LENGTH) {
    return i18n.t('auth.passwordMin', { min: PASSWORD_MIN_LENGTH });
  }
  if (value.length > PASSWORD_MAX_LENGTH) {
    return i18n.t('auth.passwordMax', { max: PASSWORD_MAX_LENGTH });
  }
  if (!PASSWORD_PATTERN.test(value)) {
    return i18n.t('Include an uppercase letter, a lowercase letter and a number.');
  }
  return null;
}

export function validateConfirmPassword(
  value: string,
  password: string,
  label = 'Passwords',
): string | null {
  if (!value) return i18n.t('Confirm your password.');
  if (value !== password) return i18n.t('auth.mismatch', { label: i18n.t(label) });
  return null;
}

export function validateVerificationCode(value: string): string | null {
  const code = value.trim();
  if (!code) return i18n.t('Verification code is required.');
  if (!OTP_PATTERN.test(code)) return i18n.t('Enter the 6-digit code from your email.');
  return null;
}

export function validateLoginForm(values: LoginValues): FieldErrors {
  const errors: FieldErrors = {};

  const username = validateLoginUsername(values.username);
  if (username) errors.username = username;

  const password = validateLoginPassword(values.password);
  if (password) errors.password = password;

  return errors;
}

export function validateRegisterEmailStep(email: string): FieldErrors {
  const errors: FieldErrors = {};
  const message = validateEmail(email, {
    maxLength: REGISTER_EMAIL_MAX_LENGTH,
    gmailOnly: true,
  });
  if (message) errors.email = message;
  return errors;
}

export function validateForgotPasswordForm(email: string): FieldErrors {
  const errors: FieldErrors = {};
  const message = validateEmail(email, {
    maxLength: RECOVERY_EMAIL_MAX_LENGTH,
    gmailOnly: true,
  });
  if (message) errors.email = message;
  return errors;
}

export function validateRegisterDetails(
  values: RegisterDetailsValues,
): FieldErrors {
  const errors: FieldErrors = {};

  const username = validateRegisterUsername(values.username);
  if (username) errors.username = username;

  const email = validateEmail(values.email, {
    maxLength: REGISTER_EMAIL_MAX_LENGTH,
    gmailOnly: true,
  });
  if (email) errors.email = email;

  const code = validateVerificationCode(values.verificationCode);
  if (code) errors.verificationCode = code;

  const password = validateNewPassword(values.password);
  if (password) errors.password = password;

  const confirmPassword = validateConfirmPassword(
    values.confirmPassword,
    values.password,
    'Passwords',
  );
  if (confirmPassword) errors.confirmPassword = confirmPassword;

  return errors;
}

export function validateResetPasswordForm(
  values: ResetPasswordValues,
): FieldErrors {
  const errors: FieldErrors = {};

  const password = validateNewPassword(values.newPassword);
  if (password) errors.newPassword = password;

  const confirmPassword = validateConfirmPassword(
    values.confirmNewPassword,
    values.newPassword,
    'Passwords',
  );
  if (confirmPassword) errors.confirmNewPassword = confirmPassword;

  return errors;
}

export interface PasswordRequirement {
  id: 'length' | 'uppercase' | 'lowercase' | 'number';
  label: string;
  met: boolean;
}

export function getPasswordRequirements(password: string): PasswordRequirement[] {
  return [
    {
      id: 'length',
      label: i18n.t('auth.reqLength', { min: PASSWORD_MIN_LENGTH }),
      met: password.length >= PASSWORD_MIN_LENGTH,
    },
    {
      id: 'uppercase',
      label: i18n.t('One uppercase letter'),
      met: /[A-Z]/.test(password),
    },
    {
      id: 'lowercase',
      label: i18n.t('One lowercase letter'),
      met: /[a-z]/.test(password),
    },
    {
      id: 'number',
      label: i18n.t('One number'),
      met: /\d/.test(password),
    },
  ];
}

export function clearFieldError(
  errors: FieldErrors,
  field: string,
): FieldErrors {
  if (!errors[field]) return errors;
  const next = { ...errors };
  delete next[field];
  return next;
}

export function getFirstErrorField(errors: FieldErrors): string | undefined {
  return Object.keys(errors)[0];
}
