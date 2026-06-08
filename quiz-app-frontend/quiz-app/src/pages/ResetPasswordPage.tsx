import ResetPasswordForm from '../features/auth/components/ResetPasswordForm';
import AuthLayout from '../components/auth/AuthLayout';
import '../features/auth/styles/auth.css';

export default function ResetPasswordPage() {
  return (
    <AuthLayout
      headline="Recover Your Path to the Arena"
      subtitle="Choose a new password for your account."
    >
      <ResetPasswordForm />
    </AuthLayout>
  );
}
