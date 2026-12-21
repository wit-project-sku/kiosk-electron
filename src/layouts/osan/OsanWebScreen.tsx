import type { KioskController } from '@renderer/hooks/useKioskController';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { EmbedBody } from '@layouts/components/web/EmbedBody';
import { OsanHeader } from './OsanHeader';
import { OsanBanner } from './OsanBanner';
import { OsanLeftNav } from './OsanLeftNav';
import { OsanPageBg } from './OsanPageBg';
import styles from './OsanWebScreen.module.css';

interface OsanWebScreenProps {
  title: string;
  url: string;
  controller: KioskController;
}

/**
 * Embeds an existing website in the BODY region only (EmbedBody); header, left nav and banner are
 * the same as every other Osan content screen. Used for 위드마켓.
 */
export function OsanWebScreen({ title, url, controller }: OsanWebScreenProps): JSX.Element {
  const goHome = (): void => controller.navigate('home', 'Back');
  /* ♿ 위드마켓_01_상품 목록 (7878:46736): promo under the mode bar, header at 719,
     the store panel from 1356 to 234 above the foot. OsanKiosk does not shift
     this screen (MODE_DEDICATED). */
  const low = useAccessibilityStore((s) => s.lowReach);

  return (
    <>
      <OsanPageBg />

      {low ? (
        <div className={styles.lowHeader}>
          <OsanHeader title={title} onHome={goHome} />
        </div>
      ) : (
        <OsanHeader title={title} onHome={goHome} />
      )}

      <EmbedBody title={title} url={url} className={low ? `${styles.body} ${styles.bodyLow}` : styles.body} />

      <OsanLeftNav onHome={goHome} />

      <OsanBanner onClick={() => controller.startPhoto()} />
    </>
  );
}
