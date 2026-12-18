import { Link } from 'react-router-dom';
import { Mascot } from '@/shared/components/ui/Mascot';
import { WorkspaceIcon } from '@/shared/components/ui/WorkspaceIcon';
import { ActiveRoomNotice } from '../components/ActiveRoomNotice';
import { useActiveRoom } from '../hooks/useActiveRoom';
import styles from '../styles/Battle.module.css';

const ROOM_FEATURES = ['Multiplayer rooms', 'Custom room settings', 'Fifty-Fifty & Double Points', 'Live standings'];

export function BattleHubPage() {
  const active = useActiveRoom();
  const activeRoom = active.resource.data?.hasActiveRoom ? active.resource.data : null;

  return <div className={styles.hubPage}>
    <section className={styles.hero} aria-labelledby="battle-arena-title">
      <div className={styles.heroCopy}>
        <p className={styles.eyebrow}>BATTLE ARENA</p>
        <h1 id="battle-arena-title">Ready to battle?</h1>
        <p className={styles.heroLead}>Challenge your friends and put your knowledge to the test.</p>
        <div className={styles.heroChips}>
          <span><WorkspaceIcon name="users" size={16} />Play together</span>
          <span><WorkspaceIcon name="clock" size={16} />Live rounds</span>
        </div>
      </div>
      <Mascot mascotId="clash" className={styles.heroMascot} alt="QuizArena battle mascot" />
    </section>

    {activeRoom && <ActiveRoomNotice active={activeRoom} onChanged={active.refresh} />}

    <section className={styles.roomMode} aria-labelledby="room-battle-title">
      <div className={styles.modeTopline}>
        <span className={styles.modeBadge}><WorkspaceIcon name="swords" size={16} />Play now</span>
        <span className={styles.modeAvailability}>Open to everyone</span>
      </div>
      <div className={styles.modeBody}>
        <div className={styles.modeCopy}>
          <h2 id="room-battle-title">Room Battle</h2>
          <p>Challenge your friends in a custom room.</p>
          <ul className={styles.featureList}>
            {ROOM_FEATURES.map(feature => <li key={feature}><WorkspaceIcon name="check" size={15} />{feature}</li>)}
          </ul>
        </div>
        <div className={styles.modeActions}>
          <Link className={styles.primaryAction} to="/battle/rooms">
            Create or join <WorkspaceIcon name="arrow" size={20} />
          </Link>
          <p>Public rooms or a private code — your call.</p>
        </div>
      </div>
    </section>

    <section className={styles.lockedGrid} aria-label="More battle modes">
      <article className={styles.lockedMode} data-tone="coral">
        <div className={styles.lockedTop}>
          <span className={styles.lockedIcon}><WorkspaceIcon name="swords" size={24} /></span>
          <span className={styles.lockTag}><WorkspaceIcon name="lock" size={15} />Locked</span>
        </div>
        <h2>Quick Match</h2>
        <p>Find a rival. Climb the ranks.</p>
        <button type="button" className={styles.comingSoon} disabled>Coming soon</button>
      </article>

      <article className={styles.lockedMode} data-tone="violet">
        <div className={styles.lockedTop}>
          <span className={styles.lockedIcon}><WorkspaceIcon name="spark" size={24} /></span>
          <span className={styles.lockTag}><WorkspaceIcon name="lock" size={15} />Locked</span>
        </div>
        <h2>NOVA Battle</h2>
        <p>Turn your lessons into an AI challenge.</p>
        <button type="button" className={styles.comingSoon} disabled>Coming soon</button>
      </article>
    </section>

    <p className={styles.hubFootnote}>Room Battle uses the questions already approved in your quizzes.</p>
  </div>;
}
