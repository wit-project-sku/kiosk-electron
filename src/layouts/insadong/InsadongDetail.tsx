import { useEffect } from 'react';
import type { KioskController } from '@renderer/hooks/useKioskController';
import { iconUrl } from '@renderer/assets/icons/insadong';
import { useRotatingBanner } from '@renderer/hooks/useRotatingBanner';
import { screenSubtitle, screenTitle, useLang } from '@renderer/lib/i18n';
import { t } from '@renderer/lib/loc';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { useDetailStore } from '@renderer/store/detailStore';
import { DETAIL_LOW_REACH_STYLE } from './barrierFree';
import { InsadongHeader } from './InsadongHeader';
import { SpotDetailCard } from '@layouts/components/shops/SpotDetailCard';
import { spotDetailData } from '@layouts/components/shops/spotDetail';
import { InsadongLeftNav } from './InsadongLeftNav';
import styles from './InsadongDetail.module.css';
import { ModeBar } from '@layouts/components/ModeBar';
import { barrierFreeTitle } from '@layouts/components/barrierFree';

interface InsadongDetailProps {
  controller: KioskController;
  debug?: boolean;
}

/** 상세 — shared list-item detail page; uses the AI 검색상세 design (SpotDetailCard). */
export function InsadongDetail({ controller }: InsadongDetailProps): JSX.Element {
  const banner = useRotatingBanner();
  const lang = useLang();
  const lowReach = useAccessibilityStore((s) => s.lowReach);
  const goHome = (): void => controller.navigate('home', 'Back');
  const item = useDetailStore((s) => s.item);
  const goBack = (): void => controller.navigate(item?.from ?? 'home', 'Back');

  // Tell the customer display which detail video to play (e.g. `eat_detail`
  // → ToEat_Detail). navigate() only reported the generic 'detail' screen.
  const from = item?.from;
  useEffect(() => {
    if (from) void window.api.kiosk.setScreen(`${from}_detail`);
  }, [from]);

  if (!item) {
    return (
      <div className={lowReach ? styles.lowRoot : undefined} style={lowReach ? DETAIL_LOW_REACH_STYLE : undefined}>
        {iconUrl('bg') && <img className={styles.bg} src={iconUrl('bg')} alt="" draggable={false} />}
        {lowReach && <ModeBar title={barrierFreeTitle(lang)} />}
        <InsadongHeader title="상세" onHome={goHome} />
      </div>
    );
  }

  const data = spotDetailData(item, lang, controller.kioskId);

  return (
    <div className={lowReach ? styles.lowRoot : undefined} style={lowReach ? DETAIL_LOW_REACH_STYLE : undefined}>
      {iconUrl('bg') && <img className={styles.bg} src={iconUrl('bg')} alt="" draggable={false} />}

      {lowReach && <ModeBar title={barrierFreeTitle(lang)} />}

      <InsadongHeader
        title={screenTitle(item.title, lang)}
        subtitle={screenSubtitle(item.title, lang) ?? t('SubHeader_Detail', lang)}
        onHome={goHome}
        onBack={goBack}
      />

      <SpotDetailCard data={data} />

      <InsadongLeftNav onHome={goHome} onBack={goBack} />

      {banner && (
        <button type="button" className={styles.banner} onClick={() => controller.startPhoto()} aria-label="가상 한복 체험">
          <img src={banner} alt="" draggable={false} />
        </button>
      )}
    </div>
  );
}
