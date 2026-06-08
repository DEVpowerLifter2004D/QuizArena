import RegisterForm from '../features/auth/components/RegisterForm';
import AuthLayout from '../components/auth/AuthLayout';
import '../features/auth/styles/auth.css';

export default function RegisterPage() {
  return (
    <AuthLayout
      headline="Begin Your Journey to Greatness"
      subtitle="Create your account and join the world's most competitive quiz arena."
    >
      <RegisterForm />
    </AuthLayout>
  );
}
