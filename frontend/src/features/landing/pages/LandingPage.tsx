/* ── LandingPage ──
   Assembles all landing sections into the full page. Authentication actions
   now navigate to the real auth routes; the approved composition is unchanged.
──────────────────────────────────────────────────────────────── */

import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { LandingHeader } from '@/features/landing/components/LandingHeader';
import { HeroSection } from '@/features/landing/components/HeroSection';
import { PathsSection } from '@/features/landing/components/PathsSection';
import { FieldbookSection } from '@/features/landing/components/FieldbookSection';
import { QuizDemoSection } from '@/features/landing/components/QuizDemoSection';
import { LearningTypesSection } from '@/features/landing/components/LearningTypesSection';
import { GrowSection } from '@/features/landing/components/GrowSection';
import { MapSection } from '@/features/landing/components/MapSection';
import { FeaturesSection } from '@/features/landing/components/FeaturesSection';
import { GoalsSection } from '@/features/landing/components/GoalsSection';
import { QuestsSection } from '@/features/landing/components/QuestsSection';
import { HowSection } from '@/features/landing/components/HowSection';
import { AboutSection } from '@/features/landing/components/AboutSection';
import { FAQSection } from '@/features/landing/components/FAQSection';
import { InsightsSection } from '@/features/landing/components/InsightsSection';
import { CTASection } from '@/features/landing/components/CTASection';
import { LandingFooter } from '@/features/landing/components/LandingFooter';
import { useScrollReveal } from '@/shared/hooks/useScrollReveal';
import { useAppDispatch, useAppSelector } from '@/features/auth/store/hooks';
import { logoutThunk } from '@/features/auth/store/authSlice';
import { POST_AUTH_REDIRECT } from '@/features/auth/data/authDestination';

export function LandingPage() {
  useScrollReveal();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const { isAuthenticated, user } = useAppSelector((state) => state.auth);

  const goToLogin = useCallback(() => {
    navigate('/login');
  }, [navigate]);

  const goToRegister = useCallback(() => {
    navigate(isAuthenticated ? POST_AUTH_REDIRECT : '/register');
  }, [isAuthenticated, navigate]);

  const handleSignOut = useCallback(() => {
    void dispatch(logoutThunk());
  }, [dispatch]);

  const handlePlay = useCallback(
    (_title: string) => {
      navigate(isAuthenticated ? POST_AUTH_REDIRECT : '/login');
    },
    [isAuthenticated, navigate],
  );

  return (
    <>
      <LandingHeader
        isAuthenticated={isAuthenticated}
        username={user?.username}
        onSignIn={goToLogin}
        onGetStarted={goToRegister}
        onSignOut={handleSignOut}
        onGoToDashboard={() => navigate(POST_AUTH_REDIRECT)}
      />
      <main>
        <HeroSection onGetStarted={goToRegister} />
        <PathsSection />
        <FieldbookSection />
        <QuizDemoSection />
        <LearningTypesSection />
        <GrowSection />
        <MapSection />
        <FeaturesSection />
        <GoalsSection />
        <QuestsSection onPlay={handlePlay} />
        <HowSection />
        <AboutSection onGetStarted={goToRegister} />
        <FAQSection />
        <InsightsSection />
        <CTASection onGetStarted={goToRegister} />
      </main>
      <LandingFooter />
    </>
  );
}
