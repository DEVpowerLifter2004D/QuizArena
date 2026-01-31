import { createContext, useContext, useState, useEffect } from 'react';
import type { User } from '../../features/auth/auth.types';
import type { ReactNode } from "react";

interface AuthContextType {
  user: User | null;
  token: string | null;
  login: (user: User, token: string) => void;
  logout: () => void;
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

useEffect(() => {
  const storedToken = localStorage.getItem('token');
  const storedUser = localStorage.getItem('user');

  if (storedToken && storedUser && storedUser !== 'undefined') {
    try {
      setToken(storedToken);
      setUser(JSON.parse(storedUser));
    } catch (error) {
      console.error('Error parsing stored user:', error);
      localStorage.removeItem('token');
      localStorage.removeItem('user');
    }
  }
  setIsLoading(false);
}, []);

// Trong auth.context.tsx, sửa hàm login
const login = (userData: User | null, newToken: string) => {
  setUser(userData);
  setToken(newToken);
  localStorage.setItem('token', newToken);
  if (userData) {
    localStorage.setItem('user', JSON.stringify(userData));
  }
};

  const logout = () => {
    setUser(null);
    setToken(null);
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  };

  return (
    <AuthContext.Provider value={{ user, token, login, logout, isLoading }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};