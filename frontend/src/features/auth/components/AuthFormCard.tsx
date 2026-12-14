import type { ReactNode } from 'react';

interface AuthFormCardProps {
  children: ReactNode;
}

export function AuthFormCard({ children }: AuthFormCardProps) {
  return <div className="auth-card">{children}</div>;
}
