import type { CSSProperties } from 'react';
import type { KioskController } from '@renderer/hooks/useKioskController';
import { screenTitle, useLang } from '@renderer/lib/i18n';
import { t } from '@renderer/lib/loc';
import { useDetailStore } from '@renderer/store/detailStore';
import type { Shop } from '@shared/types/shop';
import { ListSearch } from '@layouts/components/search/ListSearch';
import { HyehwaPageFrame } from './HyehwaPageFrame';
import { NO_IMAGE, hyehwaShopDetail } from './hyehwaShops';
import { pageSubtitle } from './pageSubtitle';

const TITLE = '검색';
/** The field: 182 from the body's y700. */
const FIELD_FOOT = 882;
/** As 인사동's: the list runs to the foot of the page, and the query is dark. */
const VARS = {
  '--search-foot': '0px',
  '--search-list-pad': '80px',
  '--search-query': 'var(--kiosk-text)',
} as CSSProperties;

/** 검색 — 인사동's page. */
export function HyehwaSearch({ controller }: { controller: KioskController }): JSX.Element {
  const lang = useLang();
  const setDetail = useDetailStore((s) => s.setItem);

  const openDetail = (shop: Shop): void => {
    setDetail(hyehwaShopDetail(shop, lang, 'search'));
    controller.navigate('detail', '검색 상세');
  };

  return (
    <HyehwaPageFrame
      controller={controller}
      title={screenTitle(TITLE, lang)}
      subtitle={pageSubtitle(TITLE, lang)}
      showBanner={false}
    >
      <ListSearch
        placeholder={t('Search_Placeholder', lang)}
        noImage={NO_IMAGE}
        onOpen={openDetail}
        keyboardTop={FIELD_FOOT}
        wrapLong
        vars={VARS}
      />
    </HyehwaPageFrame>
  );
}
