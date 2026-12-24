import type { CSSProperties } from 'react';
import type { KioskController } from '@renderer/hooks/useKioskController';
import { hwaseongIconUrl } from '@renderer/assets/icons/hwaseong';
import { pick, useLang } from '@renderer/lib/i18n';
import { shopBaseCategory } from '@renderer/lib/shops';
import { useDetailStore } from '@renderer/store/detailStore';
import type { Shop } from '@shared/types/shop';
import { ListSearch } from '@layouts/components/search/ListSearch';
import { shopDetailItem } from '@layouts/components/shops/spotDetail';
import { HwaseongHeader } from './HwaseongHeader';
import { HwaseongLeftNav } from './HwaseongLeftNav';
import { HwaseongPageBg } from './HwaseongPageBg';
import { HWASEONG_CARD_VARS } from './hwaseongLists';

const PLACEHOLDER = {
  ko: '화성휴게소에 대해 검색해보세요!',
  en: 'Search about Hwaseong Rest Area!',
  ja: '華城休憩所について検索！',
  zh: '搜索关于华城休息站的内容！',
  vi: 'Tìm kiếm về trạm dừng Hwaseong!',
  th: 'ค้นหาเกี่ยวกับจุดพักรถฮวาซอง!',
  ru: 'Поиск о зоне отдыха Хвасон!',
  id: 'Cari tentang Rest Area Hwaseong!',
};

/** 18 under the field's foot (700 + 182). */
const KEYBOARD_TOP = 900;

const VARS = {
  ...HWASEONG_CARD_VARS,
  '--search-empty': '200px 0 auto',
  // HwaseongKiosk moves the whole page down in ♿; ▲▼ stay put.
  '--search-scroll-shift': 'calc(-1 * var(--hwaseong-mode-push, 0px))',
} as CSSProperties;

/** 검색 (Figma 7909:106538) — see ListSearch. */
export function HwaseongSearch({ controller }: { controller: KioskController }): JSX.Element {
  const lang = useLang();
  const setDetail = useDetailStore((s) => s.setItem);
  const noImage = hwaseongIconUrl('noimage');

  const openDetail = (shop: Shop): void => {
    const title = shopBaseCategory(shop, lang) || '검색';
    // 화성's 상세 draws no walking route.
    setDetail({ ...shopDetailItem(shop, lang, 'search', title, noImage), route: null });
    controller.navigate('detail', '검색 상세');
  };

  return (
    <>
      <HwaseongPageBg />
      <HwaseongHeader controller={controller} title="검색" />
      <HwaseongLeftNav onHome={() => controller.navigate('home', 'Back')} />

      <ListSearch
        placeholder={pick(PLACEHOLDER, lang)}
        noImage={noImage}
        onOpen={openDetail}
        keyboardTop={KEYBOARD_TOP}
        lightBackspace
        scrollCards={3}
        vars={VARS}
      />
    </>
  );
}
