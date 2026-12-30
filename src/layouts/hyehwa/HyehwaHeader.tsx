import type { CSSProperties } from 'react';
import { hyehwaIconUrl } from '@renderer/assets/icons/hyehwa';
import { screenTitle, useLang } from '@renderer/lib/i18n';
import { useKioskStore } from '@renderer/store/kioskStore';
import { getKioskTitle } from '@shared/config/kioskLocations';
import { FixedHeader, type FixedHeaderProps } from '@layouts/components/FixedHeader';
import type { PhotoHeaderProps } from '../photo/photoChrome';

const ICONS = {
  pin: hyehwaIconUrl('location-pin'),
  home: hyehwaIconUrl('home-btn'),
  back: hyehwaIconUrl('back-arrow'),
};
const HEADER_STYLE = { '--header-ink': 'var(--kiosk-text)' } as CSSProperties;

/** The header of a 혜화 sub-page (FixedHeader); title and description come localized. */
export function HyehwaHeader(props: FixedHeaderProps): JSX.Element {
  const kioskId = useKioskStore((s) => s.config.kioskId);
  return (
    <FixedHeader {...props} siteName={getKioskTitle(kioskId)} icons={ICONS} style={HEADER_STYLE} />
  );
}

/** The same for the shared photo flow, which names its pages by title id and may have no description. */
export function HyehwaPhotoHeader({
  title,
  subtitle = '',
  ...rest
}: PhotoHeaderProps): JSX.Element {
  const lang = useLang();
  return <HyehwaHeader {...rest} title={screenTitle(title, lang)} subtitle={subtitle} />;
}
