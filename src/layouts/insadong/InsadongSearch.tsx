import type { CSSProperties } from 'react';
import type { KioskController } from '@renderer/hooks/useKioskController';
import { iconUrl } from '@renderer/assets/icons/insadong';
import { pick, useLang } from '@renderer/lib/i18n';
import { shopBaseCategory } from '@renderer/lib/shops';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { useDetailStore } from '@renderer/store/detailStore';
import type { Shop } from '@shared/types/shop';
import { ListSearch } from '@layouts/components/search/ListSearch';
import { shopDetailItem } from '@layouts/components/shops/spotDetail';
import listStyles from '@layouts/components/shops/ShopList.module.css';
import { ModeBar } from '@layouts/components/ModeBar';
import { MODE_BAR_HEIGHT, barrierFreeTitle } from '@layouts/components/barrierFree';
import bf from './barrierFree.module.css';
import { InsadongHeader } from './InsadongHeader';
import { InsadongLeftNav } from './InsadongLeftNav';

const PLACEHOLDER = {
  ko: '인사동에 대해 검색해보세요!',
  en: 'Search about Insadong!',
  ja: '仁寺洞について検索！',
  zh: '搜索关于仁寺洞的内容！',
  vi: 'Tìm kiếm về Insadong!',
  th: 'ค้นหาเกี่ยวกับอินซาดง!',
  ru: 'Поиск об Инсадоне!',
  id: 'Cari tentang Insadong!',
};

/** 7574:71201 — the header band starts at y140, so the field opens at y840. */
const STANDING_SHIFT = 140;
const SEARCH_SHIFT = { '--insa-header-shift': `${STANDING_SHIFT}px` } as CSSProperties;
/** The field's foot (700 + 182), before the shift. */
const FIELD_FOOT = 882;

/** This frame's own values: the list runs to the foot of the page, and the query is dark. */
const VARS = {
  '--search-foot': '0px',
  '--search-list-pad': '80px',
  '--search-field-pad': '75px',
  '--search-field-font': 'var(--kiosk-font, sans-serif)',
  '--search-query': '#232323',
  '--search-icon-bleed': '0px',
  '--search-line': '1',
  '--search-line-gap': '40px',
} as CSSProperties;

/** 검색 (Figma 7574:71201) — see ListSearch. */
export function InsadongSearch({ controller }: { controller: KioskController }): JSX.Element {
  const goHome = (): void => controller.navigate('home', 'Back');
  const lang = useLang();
  const lowReach = useAccessibilityStore((s) => s.lowReach);
  const setDetail = useDetailStore((s) => s.setItem);
  const noImage = iconUrl('noimage');

  const openDetail = (shop: Shop): void => {
    setDetail(
      shopDetailItem(shop, lang, 'search', shopBaseCategory(shop, lang) || '검색', noImage),
    );
    controller.navigate('detail', '검색 상세');
  };

  return (
    <div
      className={lowReach ? `${bf.lowRoot} ${bf.shiftBar}` : undefined}
      style={lowReach ? undefined : SEARCH_SHIFT}
    >
      {lowReach && <ModeBar title={barrierFreeTitle(lang)} />}
      {iconUrl('bg') && (
        <img className={listStyles.bg} src={iconUrl('bg')} alt="" draggable={false} />
      )}

      <InsadongHeader title="검색" onHome={goHome} />
      <InsadongLeftNav onHome={goHome} />

      <ListSearch
        placeholder={pick(PLACEHOLDER, lang)}
        noImage={noImage}
        onOpen={openDetail}
        keyboardTop={FIELD_FOOT + (lowReach ? MODE_BAR_HEIGHT : STANDING_SHIFT)}
        resultClip
        vars={VARS}
      />
    </div>
  );
}
