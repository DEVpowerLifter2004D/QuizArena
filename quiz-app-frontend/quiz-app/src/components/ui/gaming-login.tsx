'use client';
import { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';

interface LoginFormProps {
    onSubmit: (username: string, password: string, remember: boolean) => void;
}

interface VideoBackgroundProps {
    videoUrl: string;
}

interface FormInputProps {
    icon: string;
    type: string;
    placeholder: string;
    value: string;
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
    required?: boolean;
}

interface ToggleSwitchProps {
    checked: boolean;
    onChange: () => void;
    id: string;
}

const FormInput: React.FC<FormInputProps> = ({ icon, type, placeholder, value, onChange, required }) => {
    return (
        <div className="relative group">
            <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-[20px] text-white/40 transition-colors group-focus-within:text-primary">
                {icon}
            </span>
            <input
                type={type}
                placeholder={placeholder}
                value={value}
                onChange={onChange}
                required={required}
                className="h-[52px] w-full rounded-[14px] border border-white/[0.06] bg-white/[0.04] pl-12 pr-4 text-white transition-all placeholder:text-white/40 focus:border-primary/50 focus:outline-none focus:shadow-[0_0_20px_rgba(255,77,61,0.15)] focus:ring-1 focus:ring-primary/50"
            />
        </div>
    );
};

const ToggleSwitch: React.FC<ToggleSwitchProps> = ({ checked, onChange, id }) => {
    return (
        <div className="relative inline-block w-10 h-5 cursor-pointer">
            <input
                type="checkbox"
                id={id}
                className="sr-only"
                checked={checked}
                onChange={onChange}
            />
            <div className={`absolute inset-0 rounded-full transition-colors duration-200 ease-in-out ${checked ? 'bg-primary' : 'bg-white/20'}`}>
                <div className={`absolute left-0.5 top-0.5 w-4 h-4 rounded-full bg-white transition-transform duration-200 ease-in-out ${checked ? 'transform translate-x-5' : ''}`} />
            </div>
        </div>
    );
};

const VideoBackground: React.FC<VideoBackgroundProps> = ({ videoUrl }) => {
    const videoRef = useRef<HTMLVideoElement>(null);

    useEffect(() => {
        if (videoRef.current) {
            videoRef.current.play().catch(error => {
                console.error("Video autoplay failed:", error);
            });
        }
    }, []);

    return (
        <div className="absolute inset-0 w-full h-full overflow-hidden">
            <div className="absolute inset-0 z-10 bg-black/25" />
            <video
                ref={videoRef}
                className="absolute inset-0 min-w-full min-h-full object-cover w-auto h-auto"
                autoPlay
                loop
                muted
                playsInline
            >
                <source src={videoUrl} type="video/mp4" />
                Your browser does not support the video tag.
            </video>
            {/* Radial vignette — 4 góc tối, tập trung vào form */}
            <div
                className="absolute inset-0 z-10"
                style={{ background: 'radial-gradient(circle, transparent 40%, rgba(0,0,0,0.45) 100%)' }}
            />
        </div>
    );
};

const LoginForm: React.FC<LoginFormProps> = ({ onSubmit }) => {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [remember, setRemember] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!username.trim() || !password.trim()) return;
        setIsSubmitting(true);
        await new Promise(resolve => setTimeout(resolve, 600));
        onSubmit(username, password, remember);
        setIsSubmitting(false);
    };

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: 'easeOut' }}
            className="rounded-[28px] border border-white/10 bg-black/50 p-9 backdrop-blur-sm shadow-[0_0_32px_rgba(255,77,61,0.2),0_20px_60px_rgba(0,0,0,0.45)]"
        >
            {/* ── Header ── */}
            <div className="mb-8 text-center">
                <motion.div
                    animate={{ boxShadow: ['0 0 20px rgba(255,77,61,0.25)', '0 0 36px rgba(255,77,61,0.5)', '0 0 20px rgba(255,77,61,0.25)'] }}
                    transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
                    className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-primary/30 bg-primary/10"
                >
                    <span className="material-symbols-outlined text-[26px] text-primary" style={{ fontVariationSettings: "'FILL' 1" }}>emoji_events</span>
                </motion.div>
                <h2 className="font-heading text-2xl font-extrabold uppercase tracking-[0.18em] text-white">
                    QuizArena
                </h2>
                <p className="mt-2 text-sm font-body text-muted">
                    Master the Arena of Knowledge
                </p>
                <p className="mt-2 text-xs font-accent text-primary">【 CONQUER 】</p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
                <FormInput
                    icon="person"
                    type="text"
                    placeholder="Username or email"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required
                />

                <div className="relative">
                    <FormInput
                        icon="lock"
                        type={showPassword ? "text" : "password"}
                        placeholder="Password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                    />
                    <button
                        type="button"
                        className="absolute right-4 top-1/2 -translate-y-1/2 text-white/40 transition-colors hover:text-white focus:outline-none"
                        onClick={() => setShowPassword(!showPassword)}
                        aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                        <span className="material-symbols-outlined text-[20px]">{showPassword ? 'visibility_off' : 'visibility'}</span>
                    </button>
                </div>

                <div className="flex items-center justify-between px-1 pt-1">
                    <div className="flex items-center gap-2.5">
                        <div onClick={() => setRemember(!remember)} className="cursor-pointer">
                            <ToggleSwitch
                                checked={remember}
                                onChange={() => setRemember(!remember)}
                                id="remember-me"
                            />
                        </div>
                        <label
                            htmlFor="remember-me"
                            className="cursor-pointer text-[13px] font-body text-white/60 transition-colors hover:text-white"
                            onClick={() => setRemember(!remember)}
                        >
                            Remember me
                        </label>
                    </div>
                    <Link to="/forgot-password" className="text-[13px] font-body text-white/60 transition-colors hover:text-white">
                        Forgot password?
                    </Link>
                </div>

                <button
                    type="submit"
                    disabled={isSubmitting || !username.trim() || !password.trim()}
                    className="h-[52px] w-full rounded-[14px] bg-gradient-to-r from-[#FF4D3D] to-[#FF6B3D] font-heading text-sm font-bold uppercase tracking-widest text-white transition-all duration-300 hover:-translate-y-0.5 hover:scale-[1.02] hover:shadow-[0_0_32px_rgba(255,77,61,0.5)] active:scale-95 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0 disabled:hover:scale-100"
                >
                    {isSubmitting ? 'Entering Arena...' : 'Enter QuizArena'}
                </button>
            </form>

            {/* ── Social ── */}
            <div className="mt-7">
                <div className="relative flex items-center justify-center">
                    <div className="absolute w-full border-t border-white/10" />
                    <span className="relative bg-transparent px-4 text-[10px] font-heading font-semibold uppercase tracking-[0.25em] text-white/40">
                        Quick access via
                    </span>
                </div>

                <div className="mt-5 grid grid-cols-3 gap-3">
                    <button className="flex h-11 items-center justify-center rounded-[14px] border border-white/[0.08] bg-white/[0.04] text-white/70 transition-all hover:border-primary/50 hover:text-white">
                        <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
                            <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3l5.7-5.7C34.2 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z"/>
                            <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3l5.7-5.7C34.2 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/>
                            <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/>
                            <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37.1 40.2 44 36.5 44 24c0-1.3-.1-2.6-.4-3.9z"/>
                        </svg>
                    </button>
                    <button className="flex h-11 items-center justify-center rounded-[14px] border border-white/[0.08] bg-white/[0.04] text-white/70 transition-all hover:border-[#5865F2]/60 hover:text-white">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                            <path d="M20.3 4.4A19.9 19.9 0 0 0 15.9 3l-.2.4a13.7 13.7 0 0 1 4.2 2.1 16.9 16.9 0 0 0-14.3 0A13.7 13.7 0 0 1 9.8 3.4L9.6 3A19.9 19.9 0 0 0 5.2 4.4C2.2 8.9 1.4 13.3 1.8 17.6A19.9 19.9 0 0 0 6.5 21l.5-.7a12.9 12.9 0 0 1-2-1l.4-.3c4.3 2 8.9 2 13.2 0l.4.3a12.9 12.9 0 0 1-2 1l.5.7a19.9 19.9 0 0 0 4.7-3.4c.5-4.9-.9-9.3-3.9-13.2zM8.4 15.3c-.9 0-1.6-.8-1.6-1.8s.7-1.8 1.6-1.8 1.6.8 1.6 1.8-.7 1.8-1.6 1.8zm7.2 0c-.9 0-1.6-.8-1.6-1.8s.7-1.8 1.6-1.8 1.6.8 1.6 1.8-.7 1.8-1.6 1.8z"/>
                        </svg>
                    </button>
                    <button className="flex h-11 items-center justify-center rounded-[14px] border border-white/[0.08] bg-white/[0.04] text-white/70 transition-all hover:border-primary/50 hover:text-primary">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                            <path d="M12 2a9.6 9.6 0 0 0-9.6 9.6c0 4.2 2.7 7.8 6.5 9.1.5.1.7-.2.7-.5v-1.7c-2.6.6-3.2-1.3-3.2-1.3-.4-1.1-1.1-1.4-1.1-1.4-.9-.6.1-.6.1-.6 1 .1 1.5 1 1.5 1 .9 1.6 2.4 1.1 3 .9.1-.7.3-1.1.6-1.4-2.2-.3-4.6-1.1-4.6-5 0-1.1.4-2 1-2.7-.1-.2-.4-1.3.1-2.6 0 0 .8-.3 2.7 1a9.4 9.4 0 0 1 5 0c1.9-1.3 2.7-1 2.7-1 .5 1.3.2 2.4.1 2.6.6.7 1 1.6 1 2.7 0 3.9-2.4 4.7-4.6 5 .4.3.7.9.7 1.9v2.8c0 .3.2.6.7.5 3.8-1.3 6.5-4.9 6.5-9.1A9.6 9.6 0 0 0 12 2z"/>
                        </svg>
                    </button>
                </div>
            </div>

            <p className="mt-7 text-center text-sm font-body text-white/60">
                Don't have an account?{' '}
                <Link to="/register" className="font-semibold text-primary transition-colors hover:text-primary-hover">
                    Create Account
                </Link>
            </p>
        </motion.div>
    );
};

const QuizArenaLogin = {
    LoginForm,
    VideoBackground
};

export default QuizArenaLogin;
