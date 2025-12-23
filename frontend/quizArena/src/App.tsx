// src/App.tsx
import { Outlet } from 'react-router-dom';
import MainLayout from './components/layout/MainLayout';
import { AuthProvider } from './features/auth/auth.context';

function App() {
  return (
    <AuthProvider>
      <MainLayout>
        <Outlet />
      </MainLayout>
    </AuthProvider>
  );
}

export default App;