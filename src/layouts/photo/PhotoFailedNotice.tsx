import { useState } from 'react';
import { useLang } from '@renderer/lib/i18n';
import { ui } from '@renderer/lib/uiText';
import styles from './PhotoWorkflow.module.css';

/**
 * "We couldn't create your photo" over the outfit picker. Mounted only while the
 * workflow holds an error, so closing it lasts until the next failure: the next
 * capture clears the error, which unmounts this.
 */
export function PhotoFailedNotice(): JSX.Element | null {
  const lang = useLang();
  const [open, setOpen] = useState(true);
  if (!open) return null;
  const close = (): void => setOpen(false);
  return (
    <div className={styles.failOverlay} onClick={close} role="alertdialog">
      <div className={styles.failModal} onClick={(e) => e.stopPropagation()}>
        <p className={styles.failText}>{ui('photoFailed', lang)}</p>
        {/* `data-pad-dismiss`: the barrier-free keypad's ✕ presses this. */}
        <button type="button" className={styles.failBtn} onClick={close} data-pad-dismiss>
          {ui('close', lang)}
        </button>
      </div>
    </div>
  );
}
