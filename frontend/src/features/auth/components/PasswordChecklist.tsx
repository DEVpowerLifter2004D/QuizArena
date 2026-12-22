import { useTranslation } from 'react-i18next';
import { getPasswordRequirements } from '../validation/authValidation';

interface PasswordChecklistProps {
  password: string;
}

export function PasswordChecklist({ password }: PasswordChecklistProps) {
  const { t } = useTranslation();
  const requirements = getPasswordRequirements(password);

  return (
    <ul className="auth-checklist" aria-label={t('Password requirements')}>
      {requirements.map((requirement) => (
        <li
          key={requirement.id}
          className={requirement.met ? 'is-met' : undefined}
        >
          <span className="auth-sr-only">
            {requirement.met ? t('Met: ') : t('Not met: ')}
          </span>
          {requirement.label}
        </li>
      ))}
    </ul>
  );
}
