import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { translateMessage } from './translateMessage';

/** Returns a helper that translates stored messages and updates on language change. */
export function useLocalizedMessage(): (message?: string | null) => string {
  const { i18n } = useTranslation();
  // `resolvedLanguage` changes when the user switches languages, which makes
  // components re-render and re-translate messages already shown on screen.
  return useCallback((message?: string | null) => translateMessage(message), [i18n.resolvedLanguage]);
}
