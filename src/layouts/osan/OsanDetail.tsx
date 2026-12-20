import { useEffect } from 'react';
import type { KioskController } from '@renderer/hooks/useKioskController';
import { osanIconUrl } from '@renderer/assets/icons/osan';
import { screenSubtitle, screenTitle, useLang } from '@renderer/lib/i18n';
import { t } from '@renderer/lib/loc';
import { useDetailStore } from '@renderer/store/detailStore';
import { SpotDetailCard } from '@layouts/components/shops/SpotDetailCard';
import { spotDetailData } from '@layouts/components/shops/spotDetail';
import { useBannerDrop } from '@layouts/components/bannerDrop';
import { OsanHeader } from './OsanHeader';
import { OsanBanner } from './OsanBanner';
import { OsanLeftNav } from './OsanLeftNav';
import { isOsanList } from './osanLists';
import { OSAN_DETAIL_VARS, OSAN_LIST_DETAIL_VARS } from './osanShopDetail';

interface OsanDetailProps {
  controller: KioskController;
}

export function OsanDetail({ controller }: OsanDetailProps): JSX.Element {
  const lang = useLang();
  const bannerDrop = useBannerDrop();
  const goHome = (): void => controller.navigate('home', 'Back');
  const item = useDetailStore((s) => s.item);
  const goBack = (): void => controller.navigate(item?.from ?? 'home', 'Back');

  const from = item?.from;
  useEffect(() => {
    if (from) void window.api.kiosk.setScreen(`${from}_detail`);
  }, [from]);

  if (!item) return <OsanHeader title="상세" onHome={goHome} />;

  // OsanKiosk draws the background, outside the ♿ shift.
  return (
    <div style={bannerDrop}>
      <OsanHeader
        title={`${screenTitle(item.title, lang)} > ${screenTitle('상세', lang)}`}
        subtitle={screenSubtitle(item.title, lang) ?? t('SubHeader_Detail', lang)}
        onHome={goHome}
        onBack={goBack}
      />

      <SpotDetailCard
        data={spotDetailData(item, lang, controller.kioskId)}
        noImage={osanIconUrl('noimage')}
        vars={isOsanList(item.from) ? OSAN_LIST_DETAIL_VARS : OSAN_DETAIL_VARS}
      />

      <OsanLeftNav onHome={goHome} onBack={goBack} />

      <OsanBanner onClick={() => controller.startPhoto()} />
    </div>
  );
}
