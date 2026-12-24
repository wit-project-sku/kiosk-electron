import type { KioskController } from '@renderer/hooks/useKioskController';
import { iconUrl } from '@renderer/assets/icons/insadong';
import { useRotatingBanner } from '@renderer/hooks/useRotatingBanner';
import { BannerSlot } from '@layouts/components/BannerSlot';
import { PageBg } from '@layouts/components/PageBg';
import { EmbedBody } from '@layouts/components/web/EmbedBody';
import { InsadongHeader } from './InsadongHeader';
import { InsadongLeftNav } from './InsadongLeftNav';
import styles from './InsadongWebScreen.module.css';

interface InsadongWebScreenProps {
  title: string;
  url: string;
  controller: KioskController;
  /** Override the webview body height in px (default: fills to bottom banner). */
  bodyHeight?: number;
}

/**
 * Embeds an existing website in the BODY region only (EmbedBody); the header, left nav and bottom
 * banner are the same as every other 인사동 content screen. Used for 위드마켓 (WITStore).
 */
export function InsadongWebScreen({ title, url, controller, bodyHeight }: InsadongWebScreenProps): JSX.Element {
  const banner = useRotatingBanner();
  const goHome = (): void => controller.navigate('home', 'Back');

  return (
    <>
      <PageBg src={iconUrl('bg')} />

      <InsadongHeader title={title} onHome={goHome} />

      <EmbedBody title={title} url={url} className={styles.body} bodyHeight={bodyHeight} />

      <InsadongLeftNav onHome={goHome} />

      <BannerSlot src={banner} onClick={() => controller.startPhoto()} label="가상 한복 체험" />
    </>
  );
}
