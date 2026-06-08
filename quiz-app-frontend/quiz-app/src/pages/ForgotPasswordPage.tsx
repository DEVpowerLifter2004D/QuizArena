import ForgotPasswordForm from '../features/auth/components/ForgotPasswordForm';
import AuthLayout from '../components/auth/AuthLayout';
import '../features/auth/styles/auth.css';

export default function ForgotPasswordPage() {
  return (
    <AuthLayout
      headline="Recover Your Path to the Arena"
      subtitle="Reset your password and continue your journey toward mastery."
    >
      <ForgotPasswordForm />
    </AuthLayout>
  );
}
