import { iconUrl } from '@renderer/assets/icons/insadong';
import { FlowHeader, type FlowHeaderProps, type FlowHeaderSite } from '@layouts/components/FlowHeader';
import styles from './InsadongHeader.module.css';

const SITE: FlowHeaderSite = {
  name: 'INSADONG',
  icons: { pin: iconUrl('location-pin'), home: iconUrl('home-btn'), back: iconUrl('back-arrow') },
  star: '★',
  styles,
};

/** 인사동's sub-page header — see FlowHeader. Exact Figma metrics in InsadongHeader.module.css. */
export function InsadongHeader(props: Omit<FlowHeaderProps, 'subtitleHidden'>): JSX.Element {
  return <FlowHeader {...props} site={SITE} />;
}
