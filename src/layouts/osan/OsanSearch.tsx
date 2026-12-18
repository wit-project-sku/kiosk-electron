import type { KioskController } from '@renderer/hooks/useKioskController';
import { osanIconUrl } from '@renderer/assets/icons/osan';
import { pick, useLang, type Lang } from '@renderer/lib/i18n';
import { tExact } from '@renderer/lib/loc';
import { useDetailStore } from '@renderer/store/detailStore';
import type { Shop } from '@shared/types/shop';
import { ListSearch } from '@layouts/components/search/ListSearch';
import { OsanHeader } from './OsanHeader';
import { OsanLeftNav } from './OsanLeftNav';
import { OsanPageBg } from './OsanPageBg';
import { OSAN_CARD_VARS } from './osanLists';
import { osanShopDetail } from './osanShopDetail';

const PLACEHOLDER = {
  ko: '오색시장에 대해 검색해보세요!',
  en: 'Search about Osaek Market!',
  ja: 'オセク市場について検索！',
  zh: '搜索关于五色市场的内容！',
  vi: 'Tìm kiếm về chợ Osaek!',
  th: 'ค้นหาเกี่ยวกับตลาดโอแซก!',
  ru: 'Поиск о рынке Осэк!',
  id: 'Cari tentang Pasar Osaek!',
};

/** The field's foot: 700 + 182. */
const FIELD_FOOT = 882;

/** Localization_Osaek's Search_NoContent, without the sheet's leading "* " bullet. */
const noResult = (lang: Lang): string =>
  tExact('Search_NoContent', lang).replace(/^\s*[*•]\s*/, '');

/** 검색 (Figma 7812:107004) — see ListSearch. */
export function OsanSearch({ controller }: { controller: KioskController }): JSX.Element {
  const goHome = (): void => controller.navigate('home', 'Back');
  const lang = useLang();
  const setDetail = useDetailStore((s) => s.setItem);
  const noImage = osanIconUrl('noimage');

  const openDetail = (shop: Shop): void => {
    setDetail(osanShopDetail(shop, lang, 'search', '검색', noImage));
    controller.navigate('detail', '검색 상세');
  };

  return (
    <>
      <OsanPageBg />
      <OsanHeader title="검색" onHome={goHome} />
      <OsanLeftNav onHome={goHome} />

      <ListSearch
        placeholder={pick(PLACEHOLDER, lang)}
        noResult={noResult}
        noImage={noImage}
        onOpen={openDetail}
        keyboardTop={FIELD_FOOT}
        vars={OSAN_CARD_VARS}
      />
    </>
  );
}
