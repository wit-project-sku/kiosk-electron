import type { Roll } from './useRoll';
import { looped } from './useRoll';
import panel from './NoticePanel.module.css';
import styles from './NoticeTicker.module.css';

interface NoticeArtProps {
  /** One picture for each line of the text, or a single one that stays. */
  arts: readonly string[];
  roll: Roll;
}

/** The picture beside the 공지, rolling to the next with its line (혜화, 2026-12-23). */
export function NoticeArt({ arts, roll }: NoticeArtProps): JSX.Element {
  const step = arts.length > 1 ? roll.step : 0;
  const pictures = looped(arts);
  return (
    <div className={`${panel.art} ${styles.window}`}>
      <div
        className={roll.rolling ? `${styles.track} ${styles.rolling}` : styles.track}
        // The track is as tall as the window, one picture: 100% is one step.
        style={{ height: '100%', transform: `translateY(${-step * 100}%)` }}
        onTransitionEnd={roll.onRolled}
      >
        {pictures.map((src, i) => (
          <img
            key={i}
            className={styles.picture}
            src={src}
            alt=""
            draggable={false}
            data-testid={i === step ? 'home-notice-art' : undefined}
          />
        ))}
      </div>
    </div>
  );
}
