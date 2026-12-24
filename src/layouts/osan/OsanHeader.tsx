import { osanIconUrl } from '@renderer/assets/icons/osan';
import { FlowHeader, type FlowHeaderProps, type FlowHeaderSite } from '@layouts/components/FlowHeader';
import styles from './OsanHeader.module.css';

const STAR = osanIconUrl('header-star');

const SITE: FlowHeaderSite = {
  name: 'OSAEK MARKET',
  icons: {
    pin: osanIconUrl('location-pin'),
    home: osanIconUrl('home-btn'),
    back: osanIconUrl('back-arrow'),
  },
  star: STAR && <img className={styles.starImg} src={STAR} alt="" draggable={false} />,
  // Some sheet title cells are authored as bullet lines ("* 언어선택").
  titleMarker: /^\s*[*★•]\s*/,
  styles,
};

/** 오색시장's sub-page header — see FlowHeader. Exact Figma metrics in OsanHeader.module.css. */
export function OsanHeader(props: FlowHeaderProps): JSX.Element {
  return <FlowHeader {...props} site={SITE} />;
}
