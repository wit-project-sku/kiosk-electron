import type { KioskController } from '@renderer/hooks/useKioskController';
import { hwaseongIconUrl } from '@renderer/assets/icons/hwaseong';
import {
  FlowHeader,
  type FlowHeaderProps,
  type FlowHeaderSite,
} from '@layouts/components/FlowHeader';
import styles from './HwaseongHeader.module.css';

const STAR = hwaseongIconUrl('header-star');

const SITE: FlowHeaderSite = {
  name: 'HWASEONG S/A',
  icons: {
    pin: hwaseongIconUrl('header-location'),
    home: hwaseongIconUrl('header-home'),
    back: hwaseongIconUrl('header-back'),
  },
  star: STAR && <img className={styles.starImg} src={STAR} alt="" draggable={false} />,
  // Bullet lines ("* 언어선택"), and the "(준비중)" / "(Soon)" the sheet leaves on live pages.
  titleMarker:
    /^\s*[*★•]\s*|\s*[(（][^)）]*(?:준비\s?중|soon|準備中|筹备中|籌備中)[^)）]*[)）]\s*/gi,
  styles,
};

interface Props extends Omit<FlowHeaderProps, 'onHome'> {
  /** Goes home when no onHome is given. */
  controller?: KioskController;
  onHome?: () => void;
}

/** 화성휴게소's sub-page header — see FlowHeader. Exact Figma metrics in HwaseongHeader.module.css. */
export function HwaseongHeader({ controller, onHome, ...rest }: Props): JSX.Element {
  return (
    <FlowHeader
      {...rest}
      onHome={onHome ?? ((): void => controller?.navigate('home', 'Back'))}
      site={SITE}
    />
  );
}
