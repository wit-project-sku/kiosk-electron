/**
 * 도와줘 '휴' — Figma 7956:75860: the shared PlaceList with facility cards (name · category, 위치,
 * phone, one photo) and no ㄱ–ㅎ row. The facilities are the witteria shops under base "휴 도와줘";
 * the API gives them no second category, so each is bucketed into a tab by its Korean name.
 */
import { useMemo, useState, type CSSProperties } from 'react';
import type { KioskController } from '@renderer/hooks/useKioskController';
import type { Shop } from '@shared/types/shop';
import { hwaseongIconUrl } from '@renderer/assets/icons/hwaseong';
import { useDetailStore } from '@renderer/store/detailStore';
import { useShopStore } from '@renderer/store/shopStore';
import { facilityLabel, useLang } from '@renderer/lib/i18n';
import { PlaceList } from '@layouts/components/shops/PlaceList';
import { shopDetailItem } from '@layouts/components/shops/spotDetail';
import { shopAddress, shopImages, shopName, shopsForBase } from '@renderer/lib/shops';
import { HwaseongHeader } from './HwaseongHeader';
import { HwaseongLeftNav } from './HwaseongLeftNav';
import { HwaseongPageBg } from './HwaseongPageBg';
import { HWASEONG_LIST_VARS } from './hwaseongLists';

/** witteria API base category for the 도와줘 '휴' facility finder (kioskId=5). */
const BASE_CATEGORY = '휴 도와줘';

/** The frame's facility tabs, two rows of five. 상인회 = "all". */
const TABS = ['상인회', '편의점', '병원', '약국', '은행', '환전소', '종교', '화장실', '흡연실', '기타'];
const ALL_TAB = '상인회';

const TITLE = "도와줘 '휴'";

/** ♿ (7956:77417): no ㄱ–ㅎ row under the tabs, so they sit higher (3213 → 3588). */
const VARS = {
  ...HWASEONG_LIST_VARS,
  '--list-low-foot': 'calc(252px + var(--hwaseong-mode-push, 0px))',
} as CSSProperties;

/** Map a facility's Korean name to its tab. */
function facilityCategory(nameKr: string): string {
  if (nameKr.includes('화장실')) return '화장실';
  if (nameKr.includes('편의점')) return '편의점';
  if (nameKr.includes('흡연')) return '흡연실';
  if (nameKr.includes('약국')) return '약국';
  if (nameKr.includes('병원') || nameKr.includes('의원')) return '병원';
  if (nameKr.includes('은행') || nameKr.includes('ATM')) return '은행';
  if (nameKr.includes('환전')) return '환전소';
  if (nameKr.includes('교회') || nameKr.includes('성당') || nameKr.includes('사찰')) return '종교';
  return '기타';
}

interface Props {
  controller: KioskController;
  /** When '화장실', open filtered to the restrooms (화장실 tile). */
  defaultTab?: string;
}

export function HwaseongHelp({ controller, defaultTab }: Props): JSX.Element {
  const lang = useLang();
  const shops = useShopStore((s) => s.shops);
  const setDetail = useDetailStore((s) => s.setItem);
  const [activeTab, setActiveTab] = useState(defaultTab ?? ALL_TAB);
  const goHome = (): void => controller.navigate('home', 'Back');
  const baseShops = useMemo(() => shopsForBase(shops, BASE_CATEGORY), [shops]);
  const visible = useMemo(
    () =>
      activeTab === ALL_TAB
        ? baseShops
        : baseShops.filter((s) => facilityCategory(s.shopNameKr) === activeTab),
    [baseShops, activeTab],
  );

  const noImg = hwaseongIconUrl('noimage');

  const openDetail = (shop: Shop): void => {
    setDetail({
      ...shopDetailItem(shop, lang, controller.screen, TITLE, noImg),
      category: facilityLabel(facilityCategory(shop.shopNameKr), lang),
      // 화성's 상세 draws no walking route.
      route: null,
    });
    controller.navigate('detail', `${TITLE} 상세`);
  };

  return (
    <>
      <HwaseongPageBg />
      <HwaseongHeader controller={controller} title={TITLE} onHome={goHome} />
      <PlaceList
        facility
        tabs={TABS.map((id) => ({ id, label: facilityLabel(id, lang) }))}
        tab={activeTab}
        onTab={setActiveTab}
        rows={visible.map((shop) => ({
          key: shop.id,
          name: shopName(shop, lang),
          category: facilityLabel(facilityCategory(shop.shopNameKr), lang),
          address: shopAddress(shop, lang),
          line: shop.tel ?? '',
          photos: [shopImages(shop)[0] ?? noImg],
          onOpen: () => openDetail(shop),
        }))}
        vars={VARS}
      />
      <HwaseongLeftNav onHome={goHome} />
    </>
  );
}
