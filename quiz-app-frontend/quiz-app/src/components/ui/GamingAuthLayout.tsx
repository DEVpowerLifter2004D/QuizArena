import QuizArenaLogin from './gaming-login';

interface GamingAuthLayoutProps {
  children: React.ReactNode;
}

export default function GamingAuthLayout({ children }: GamingAuthLayoutProps) {
  return (
    <div className="relative min-h-screen w-full flex items-center justify-center px-4 py-12">
      <QuizArenaLogin.VideoBackground videoUrl="/videos/arena-bg.mp4" />
      <div className="relative z-20 w-full max-w-md">
        {children}
      </div>
      <footer className="absolute bottom-4 left-0 right-0 text-center text-white/60 text-sm z-20">
        © 2024 QuizArena. Master the Arena of Knowledge.
      </footer>
    </div>
  );
}
