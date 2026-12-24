import { useCallback, useMemo, useRef } from 'react';
import type { KioskController } from '@renderer/hooks/useKioskController';
import { screenTitle, useLang } from '@renderer/lib/i18n';
import { t } from '@renderer/lib/loc';
import { shopImages } from '@renderer/lib/shops';
import { useDetailStore } from '@renderer/store/detailStore';
import { useShopStore } from '@renderer/store/shopStore';
import { getKioskLocation } from '@shared/config/kioskLocations';
import type { Shop } from '@shared/types/shop';
import { useFitText } from '@layouts/components/fitText';
import { AttractionGrid } from '@layouts/components/shops/AttractionGrid';
import { HyehwaPageFrame } from './HyehwaPageFrame';
import { HYEHWA_SIGHTS, NO_IMAGE, hyehwaShopDetail, isIn } from './hyehwaShops';
import { pageSubtitle } from './pageSubtitle';
import styles from './HyehwaAbout.module.css';

/**
 * 여기는 혜화 — 인사동's 여기는 인사동 with its 관광명소 tab only: 혜화's historic sites on the map
 * and as cards. 역사 and 문화 have no copy yet, so they have no tab.
 */
export function HyehwaAbout({ controller }: { controller: KioskController }): JSX.Element {
  const { kioskId, navigate } = controller;
  const lang = useLang();
  const shops = useShopStore((s) => s.shops);
  const setDetail = useDetailStore((s) => s.setItem);
  const tabsRef = useRef<HTMLDivElement>(null);
  const tab = t('Here_Attraction', lang);
  useFitText(tabsRef, styles.tab, lang !== 'ko', 0.6, tab);

  /* Places with a photo first; the server's order within each group. */
  const places = useMemo(() => {
    const sights = shops.filter((s) => isIn(s, HYEHWA_SIGHTS));
    const hasPhoto = (s: Shop): boolean => shopImages(s).length > 0;
    return [...sights.filter(hasPhoto), ...sights.filter((s) => !hasPhoto(s))];
  }, [shops]);

  const origin = useMemo(() => {
    const { lat, lon } = getKioskLocation(kioskId).coordinates;
    return { lat, lng: lon };
  }, [kioskId]);

  const open = useCallback(
    (shop: Shop): void => {
      setDetail(hyehwaShopDetail(shop, lang, 'about'));
      navigate('detail', `${HYEHWA_SIGHTS.title} 상세`);
    },
    [lang, navigate, setDetail],
  );

  return (
    <HyehwaPageFrame
      controller={controller}
      title={screenTitle(HYEHWA_SIGHTS.title, lang)}
      subtitle={pageSubtitle(HYEHWA_SIGHTS.title, lang)}
      showBanner={false}
    >
      <div ref={tabsRef} className={styles.tabs}>
        <div className={styles.tab}>{tab}</div>
      </div>
      <AttractionGrid places={places} origin={origin} noImage={NO_IMAGE} onOpen={open} />
    </HyehwaPageFrame>
  );
}
