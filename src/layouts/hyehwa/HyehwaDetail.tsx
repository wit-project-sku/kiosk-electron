import { useEffect, type CSSProperties } from 'react';
import type { KioskController } from '@renderer/hooks/useKioskController';
import { screenTitle, useLang } from '@renderer/lib/i18n';
import { tPlain } from '@renderer/lib/loc';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { useDetailStore } from '@renderer/store/detailStore';
import { SpotDetailCard } from '@layouts/components/shops/SpotDetailCard';
import { spotDetailData } from '@layouts/components/shops/spotDetail';
import { HyehwaPageFrame } from './HyehwaPageFrame';

const CARD_COLOURS = { '--walk-pill': 'rgba(219, 255, 235, 0.8)' } as CSSProperties;
/** ♿: the banner is at the top, so the card runs to the foot of the page. */
const CARD_LOW = { ...CARD_COLOURS, '--insa-banner-reserve': '0px' } as CSSProperties;

/** 상세 of a shop — 인사동's card in the 혜화 frame. */
export function HyehwaDetail({ controller }: { controller: KioskController }): JSX.Element {
  const lang = useLang();
  const lowReach = useAccessibilityStore((s) => s.lowReach);
  const item = useDetailStore((s) => s.item);
  const from = item?.from;

  // Tell the customer display which detail clip to play (as InsadongDetail).
  useEffect(() => {
    if (from) void window.api.kiosk.setScreen(`${from}_detail`);
  }, [from]);

  return (
    <HyehwaPageFrame
      controller={controller}
      title={screenTitle(item?.title ?? '상세', lang)}
      subtitle={tPlain('SubHeader_Detail', lang)}
      onBack={() => controller.navigate(from ?? 'home', 'Back')}
    >
      {item && (
        <div style={lowReach ? CARD_LOW : CARD_COLOURS}>
          <SpotDetailCard data={spotDetailData(item, lang, controller.kioskId)} />
        </div>
      )}
    </HyehwaPageFrame>
  );
}
