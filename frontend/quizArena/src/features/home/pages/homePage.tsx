import React, { useEffect, useRef, useLayoutEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/auth.context';
import styles from '../../../styles/homePage.module.scss';
import { 
  Gamepad2, 
  Trophy, 
  Zap, 
  Target,
  Users,
  ArrowRight,
  Circle,
  Square,
  Triangle,
  Hexagon,
  Instagram,
  Twitter,
  Youtube,
  Twitch
} from 'lucide-react';
import imageA from'../../../images/Gemini_Generated_Image_vuzs9fvuzs9fvuzs.png'
const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const revealRefs = useRef<(HTMLElement | null)[]>([]);
  const statsAnimated = useRef(false);
  const hasInitialReveal = useRef(false);

  // ===== SCROLL REVEAL - FINAL FIX USING useLayoutEffect =====
  useLayoutEffect(() => {
    const forceInitialReveal = () => {
      revealRefs.current.forEach(element => {
        if (element) {
          element.classList.add(styles.revealed);
        }
      });
      hasInitialReveal.current = true;
    };
    forceInitialReveal();
  }, []);

  // Scroll listener for subsequent reveals
  useEffect(() => {
    const revealOnScroll = () => {
      const windowHeight = window.innerHeight;
      const revealPoint = 150;

      revealRefs.current.forEach(element => {
        if (element && !element.classList.contains(styles.revealed)) {
          const rect = element.getBoundingClientRect();
          if (rect.top < windowHeight - revealPoint) {
            element.classList.add(styles.revealed);
          }
        }
      });
    };

    window.addEventListener('scroll', revealOnScroll);
    window.addEventListener('resize', revealOnScroll);
    
    return () => {
      window.removeEventListener('scroll', revealOnScroll);
      window.removeEventListener('resize', revealOnScroll);
    };
  }, []);

  // ===== STATS COUNTER ANIMATION =====
  useEffect(() => {
    if (statsAnimated.current) return;
    
    const animateStats = () => {
      const statElements = document.querySelectorAll(`.${styles.statValue}`);
      if (statElements.length === 0) return;
      
      statsAnimated.current = true;
      
      statElements.forEach(stat => {
        const text = stat.textContent || '';
        const hasPlus = text.includes('+');
        const hasPercent = text.includes('%');
        const hasK = text.includes('K');
        const hasM = text.includes('M');
        
        let numericValue = parseInt(text.replace(/[^0-9]/g, ''), 10) || 0;
        
        if (hasK) numericValue = numericValue * 1000;
        if (hasM) numericValue = numericValue * 1000000;
        
        if (numericValue === 0) return;
        
        let current = 0;
        const increment = numericValue / 60;
        const stepTime = 25;
        
        const counter = setInterval(() => {
          current += increment;
          
          if (current >= numericValue) {
            current = numericValue;
            clearInterval(counter);
          }
          
          let displayValue: string | number = Math.floor(current);
          
          if (hasM) {
            displayValue = Math.floor(displayValue / 1000000);
            displayValue = displayValue + 'M';
          } else if (hasK) {
            displayValue = Math.floor(displayValue / 1000);
            displayValue = displayValue + 'K';
          }
          
          if (hasPlus) displayValue += '+';
          if (hasPercent) displayValue += '%';
          
          stat.textContent = displayValue.toString();
        }, stepTime);
      });
    };

    const timer = setTimeout(animateStats, 800);
    return () => clearTimeout(timer);
  }, []);

  // ===== PARALLAX SHAPES =====
  useEffect(() => {
    const handleParallax = () => {
      const scrolled = window.pageYOffset;
      const shapes = document.querySelectorAll(`.${styles.shape}`);
      
      shapes.forEach((shape, index) => {
        const speed = 0.3 + (index * 0.15);
        const yPos = -(scrolled * speed);
        (shape as HTMLElement).style.transform = `translateY(${yPos}px)`;
      });
    };

    window.addEventListener('scroll', handleParallax);
    return () => window.removeEventListener('scroll', handleParallax);
  }, []);

  const handleEnterArena = () => {
    if (user) {
      navigate('/lobby');
    } else {
      navigate('/login');
    }
  };

  const handleEmailSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const input = form.querySelector('input') as HTMLInputElement;
    const email = input.value;
    
    if (email && email.includes('@')) {
      alert('Thank you for subscribing! Welcome to Quiz Arena.');
      input.value = '';
    } else {
      alert('Please enter a valid email address.');
    }
  };

  return (
    <>
      {/* Hero Section */}
      <section className={styles.hero}>
        <div className={styles.heroBgShapes}>
          <div className={`${styles.shape} ${styles.shape1}`}></div>
          <div className={`${styles.shape} ${styles.shape2}`}></div>
          <div className={`${styles.shape} ${styles.shape3}`}></div>
        </div>
        
        <div className={styles.heroContainer}>
          <div className={styles.heroContent}>
            <div className={styles.heroBadge}>NEW BATTLE</div>
            <h1 className={styles.heroTitle}>
              <span className={styles.heroLine1}>SOLID</span>
              <span className={styles.heroLine2}>GAME</span>
            </h1>
            <p className={styles.heroSubtitle}>Test your knowledge. Defeat your rivals. Survive the Arena.</p>
            
            <div className={styles.heroStats}>
              <div className={styles.statItem}>
                <div className={styles.statValue}>150K+</div>
                <div className={styles.statLabel}>Active Players</div>
              </div>
              <div className={styles.statItem}>
                <div className={styles.statValue}>1M</div>
                <div className={styles.statLabel}>Games Played</div>
              </div>
              <div className={styles.statItem}>
                <div className={styles.statValue}>50K+</div>
                <div className={styles.statLabel}>Questions</div>
              </div>
              <div className={styles.statItem}>
                <div className={styles.statValue}>10%</div>
                <div className={styles.statLabel}>Win Rate</div>
              </div>
            </div>

            <button className={styles.btnPrimary} onClick={handleEnterArena}>
              <span>ENTER THE ARENA</span>
              <ArrowRight size={20} />
            </button>
          </div>

          <div className={styles.heroImage}>
            <div className={styles.heroImageWrapper}>
              <div className={styles.imageGlow}></div>
             <div className={styles.imagePlayer}>
  <img 
    src={imageA}  // hoặc unnamed.jpg nếu muốn dùng cái kia
    alt="Quiz Pattern" 
    style={{ width: '1030%', height: '100%', objectFit: 'cover' }} 
  />
</div>
            </div>
          </div>
        </div>

        <div className={styles.scrollIndicator}>
          <span>Scroll to explore</span>
          <div className={styles.scrollArrow}></div>
        </div>
      </section>

      {/* Game Modes Section */}
      <section className={`${styles.gameModes} ${styles.reveal}`} ref={el => { revealRefs.current[0] = el }}>
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>DAECHI AWAITS YOUR DECISION</h2>
        </div>

        <div className={styles.modesContainer}>
          <div className={`${styles.modeCard} ${styles.modeSquid}`}>
            <div className={styles.modeShape}></div>
            <div className={styles.modeContent}>
              <h3 className={styles.modeTitle}>
                <Target size={32} strokeWidth={2} style={{ display: 'inline', marginRight: '12px', verticalAlign: 'middle' }} />
                WILL YOU GO 1v1?
              </h3>
              <p className={styles.modeDescription}>Face your opponent head-to-head. Only one survives.</p>
              <ul className={styles.modeFeatures}>
                <li>Real-time battles</li>
                <li>Ranked matchmaking</li>
                <li>Instant elimination</li>
              </ul>
              <button className={styles.modeBtn} onClick={handleEnterArena}>
                <span>JOIN NOW</span>
              </button>
            </div>
          </div>

          <div className={`${styles.modeCard} ${styles.modeBreak}`}>
            <div className={styles.modeShape}></div>
            <div className={styles.modeContent}>
              <h3 className={styles.modeTitle}>
                <Users size={32} strokeWidth={2} style={{ display: 'inline', marginRight: '12px', verticalAlign: 'middle' }} />
                WILL YOU GO BREAK?
              </h3>
              <p className={styles.modeDescription}>Compete against multiple opponents. Survival of the smartest.</p>
              <ul className={styles.modeFeatures}>
                <li>Up to 50 players</li>
                <li>Tournament style</li>
                <li>Winner takes all</li>
              </ul>
              <button className={styles.modeBtn} onClick={handleEnterArena}>
                <span>JOIN NOW</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Games Section */}
      <section className={`${styles.featuredGames} ${styles.reveal}`} ref={el => { revealRefs.current[1] = el }}>
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>THE FEATURED GAMES</h2>
        </div>

        <div className={styles.gamesGrid}>
          <div className={styles.gameCard}>
            <div className={`${styles.gameVisual} ${styles.gameVisual1}`}>
              <Circle size={80} strokeWidth={2} style={{ opacity: 0.4 }} />
            </div>
            <div className={styles.gameInfo}>
              <h3 className={styles.gameName}>MARBLES</h3>
              <p className={styles.gameDescription}>Test your logic and strategy. Each question is a gamble. Choose wisely or lose everything.</p>
              <button className={styles.gameBtn} onClick={handleEnterArena}>
                <span>PLAY NOW</span>
              </button>
            </div>
          </div>

          <div className={styles.gameCard}>
            <div className={`${styles.gameVisual} ${styles.gameVisual2}`}>
              <Square size={80} strokeWidth={2} style={{ opacity: 0.4 }} />
            </div>
            <div className={styles.gameInfo}>
              <h3 className={styles.gameName}>PLATFORM CHAOS CHALLENGE</h3>
              <p className={styles.gameDescription}>Navigate through categories like stepping stones. One wrong answer and you fall into the abyss.</p>
              <button className={styles.gameBtn} onClick={handleEnterArena}>
                <span>PLAY NOW</span>
              </button>
            </div>
          </div>

          <div className={styles.gameCard}>
            <div className={`${styles.gameVisual} ${styles.gameVisual3}`}>
              <Triangle size={80} strokeWidth={2} style={{ opacity: 0.4 }} />
            </div>
            <div className={styles.gameInfo}>
              <h3 className={styles.gameName}>TUG OF WAR</h3>
              <p className={styles.gameDescription}>Team-based battle royale. Answer faster and smarter to pull your team to victory.</p>
              <button className={styles.gameBtn} onClick={handleEnterArena}>
                <span>PLAY NOW</span>
              </button>
            </div>
          </div>

          <div className={styles.gameCard}>
            <div className={`${styles.gameVisual} ${styles.gameVisual4}`}>
              <Hexagon size={80} strokeWidth={2} style={{ opacity: 0.4 }} />
            </div>
            <div className={styles.gameInfo}>
              <h3 className={styles.gameName}>GLASS BRIDGE</h3>
              <p className={styles.gameDescription}>Memory and elimination game. Remember the correct answers or fall through the glass.</p>
              <button className={styles.gameBtn} onClick={handleEnterArena}>
                <span>PLAY NOW</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Question Section */}
      <section className={`${styles.questionSection} ${styles.reveal}`} ref={el => { revealRefs.current[2] = el }}>
        <div className={styles.questionContainer}>
          <h2 className={styles.questionTitle}>DO YOU HAVE WHAT IT TAKES TO SURVIVE?</h2>
          <button className={styles.btnPrimary} onClick={handleEnterArena}>
            <span>START YOUR JOURNEY</span>
            <Zap size={20} />
          </button>
        </div>
      </section>

      {/* Community Section */}
      <section className={`${styles.community} ${styles.reveal}`} ref={el => { revealRefs.current[3] = el }}>
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>JOIN THE CONVERSATION</h2>
          <p className={styles.sectionSubtitle}>Connect with survivors. Share your strategies.</p>
        </div>

        <div className={styles.communityGrid}>
          {[Instagram, Twitter, Youtube, Twitch, Instagram, Twitter, Youtube, Twitch].map((Icon, index) => (
            <div key={index} className={styles.communityCard}>
              <Icon size={48} strokeWidth={1.5} style={{ opacity: 0.3 }} />
            </div>
          ))}
        </div>

        <div className={styles.hashtags}>
          <span>#SquidGameChallenge</span>
          <span>#QuizArenaWinner</span>
          <span>#FrontMan</span>
          <span>#Survived</span>
        </div>
      </section>

      {/* Character Quiz Section */}
      <section className={`${styles.characterQuiz} ${styles.reveal}`} ref={el => { revealRefs.current[4] = el }}>
        <div className={styles.quizContainer}>
          <h2 className={styles.quizTitle}>WHICH SQUID GAME CHARACTER ARE YOU?</h2>
          <button className={styles.btnPrimary} onClick={handleEnterArena}>
            <span>TAKE THE QUIZ</span>
            <Trophy size={20} />
          </button>
        </div>
      </section>

      {/* Final CTA */}
      <section className={`${styles.finalCta} ${styles.reveal}`} ref={el => { revealRefs.current[5] = el }}>
        <div className={styles.ctaContent}>
          <h2 className={styles.ctaTitle}>STAY UPDATED</h2>
          <p className={styles.ctaSubtitle}>Subscribe for new games, tournaments, and survival tips</p>
          <form className={styles.ctaForm} onSubmit={handleEmailSubmit}>
            <input type="email" placeholder="Enter your email" className={styles.ctaInput} required />
            <button type="submit" className={styles.ctaSubmit}>
              <span>SUBSCRIBE</span>
            </button>
          </form>
        </div>
      </section>
    </>
  );
};

export default HomePage;