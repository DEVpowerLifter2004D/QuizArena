/* ── API error normalization ──
   The backend returns a mix of shapes:
   - `{ error: "message" }` for handled service exceptions
   - `{ message: "..." }` for a few endpoints
   - ProblemDetails `{ title, errors: { Field: ["..."] } }` for model validation
   Normalize all of them into a predictable client structure.
──────────────────────────────────────────────────────────────── */

import axios from 'axios';

export interface NormalizedApiError {
  message: string;
  status: number | null;
  fieldErrors: Record<string, string>;
  isNetworkError: boolean;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function readString(
  record: Record<string, unknown>,
  key: string,
): string | null {
  const value = record[key];
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function readFieldErrors(value: unknown): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  if (!isRecord(value)) return fieldErrors;

  for (const [key, rawValue] of Object.entries(value)) {
    let message: string | null = null;

    if (typeof rawValue === 'string') {
      message = rawValue.trim() || null;
    } else if (Array.isArray(rawValue)) {
      const first = rawValue.find(
        (entry): entry is string =>
          typeof entry === 'string' && entry.trim().length > 0,
      );
      message = first?.trim() ?? null;
    }

    if (message) {
      const field = key.charAt(0).toLowerCase() + key.slice(1);
      fieldErrors[field] = message;
    }
  }

  return fieldErrors;
}

// Messages are stored as English translation keys so screens can re-translate
// existing notices when the user switches language.
function fallbackForStatus(status: number | null): string {
  if (status === null) {
    return 'We could not reach the arena server. Check your connection and try again.';
  }
  if (status === 400) return 'Please check the form and try again.';
  if (status === 401) return 'Your session has expired. Please sign in again.';
  if (status === 403) return 'You do not have permission to do that.';
  if (status === 404) return 'That request could not be found.';
  if (status === 409) return 'That action conflicts with existing data.';
  if (status === 429) return 'Too many attempts. Please wait a moment and try again.';
  return 'The arena server hit a snag. Please try again in a moment.';
}

export function normalizeApiError(error: unknown): NormalizedApiError {
  if (!axios.isAxiosError(error)) {
    return {
      message: 'Something went wrong. Please try again.',
      status: null,
      fieldErrors: {},
      isNetworkError: false,
    };
  }

  const status = error.response?.status ?? null;
  const data: unknown = error.response?.data;

  let serverMessage: string | null = null;
  let fieldErrors: Record<string, string> = {};

  if (isRecord(data)) {
    serverMessage =
      readString(data, 'error') ??
      readString(data, 'message') ??
      readString(data, 'title');
    fieldErrors = readFieldErrors(data.errors);
  }

  const isNetworkError = status === null || status === 0;
  let message = fallbackForStatus(isNetworkError ? null : status);
  if (serverMessage !== null && status !== null && status < 500) {
    message = serverMessage;
  }

  return {
    message,
    status,
    fieldErrors,
    isNetworkError,
  };
}
