/**
 * Shared 전국시장 / 전국 휴게소 list — Figma 7956:62204: places from the bundled nationwide sheet,
 * grouped by region tab, on the shared PlaceList.
 */
import { useMemo, useState } from 'react';
import type { KioskController } from '@renderer/hooks/useKioskController';
import { hwaseongIconUrl } from '@renderer/assets/icons/hwaseong';
import { useDetailStore } from '@renderer/store/detailStore';
import { provinceLabel, useLang } from '@renderer/lib/i18n';
import { padImages } from '@renderer/lib/shops';
import { NATIONWIDE_MARKETS, type NationwideMarket } from '@renderer/data/nationwideMarkets.generated';
import { pickText } from '@renderer/data/types';
import { PlaceList } from '@layouts/components/shops/PlaceList';
import { HwaseongHeader } from './HwaseongHeader';
import { HwaseongLeftNav } from './HwaseongLeftNav';
import { HwaseongPageBg } from './HwaseongPageBg';
import { HWASEONG_LIST_VARS } from './hwaseongLists';
import { leadingChosung, type Chosung } from '@renderer/lib/chosung';

/** One region tab: the sheet `province.ko` values it holds, and the Korean
 *  label when it differs from the first of them (서울 → 서울시). */
export interface RegionTab {
  provinces: string[];
  ko?: string;
}

interface Props {
  controller: KioskController;
  /** Header title id — also the 상세 page's title (e.g. '전국시장', '전국 휴게소'). */
  title: string;
  tabs: RegionTab[];
  /** The rows to list — 전국시장's markets (default) or 전국휴게소's service areas. */
  data?: readonly NationwideMarket[];
}

export function HwaseongMarketList({ controller, title, tabs, data = NATIONWIDE_MARKETS }: Props): JSX.Element {
  const lang = useLang();
  const setDetail = useDetailStore((s) => s.setItem);
  const [active, setActive] = useState(0);
  const [initial, setInitial] = useState<Chosung | ''>('');

  const tabLabel = (tab: RegionTab): string =>
    lang === 'ko' && tab.ko ? tab.ko : provinceLabel(tab.provinces[0] ?? '', lang);

  const visible = useMemo(() => {
    const provinces = new Set(tabs[active]?.provinces ?? []);
    return data.filter(
      (m) => provinces.has(m.province.ko.trim()) && (!initial || leadingChosung(m.name.ko ?? '') === initial),
    );
  }, [data, tabs, active, initial]);

  const noImg = hwaseongIconUrl('noimage');

  const openDetail = (m: NationwideMarket): void => {
    setDetail({
      from: controller.screen,
      title,
      name: pickText(m.name, lang),
      category: pickText(m.district, lang),
      photos: noImg ? [noImg] : [],
      address: pickText(m.address, lang),
      hours: pickText(m.openTime, lang),
      phone: m.tel,
      description: pickText(m.description, lang),
      tags: pickText(m.hashtag, lang),
      rating: '',
      instagram: '',
      blogReviews: m.naverLink,
    });
    controller.navigate('detail', `${title} 상세`);
  };

  return (
    <>
      <HwaseongPageBg />
      <HwaseongHeader controller={controller} title={title} />
      <PlaceList
        tabs={tabs.map((tab, i) => ({ id: String(i), label: tabLabel(tab) }))}
        tab={String(active)}
        onTab={(id) => setActive(Number(id))}
        initials={{
          value: initial,
          onPick: (letter) => setInitial((cur) => (cur === letter ? '' : letter)),
        }}
        rows={visible.map((m, i) => ({
          key: `${m.name.ko}-${i}`,
          name: pickText(m.name, lang),
          category: pickText(m.district, lang) || provinceLabel(m.province.ko.trim(), lang),
          address: pickText(m.address, lang),
          line: pickText(m.description, lang),
          // The sheet carries no photos: both slots show the placeholder.
          photos: padImages([], noImg, 2),
          onOpen: () => openDetail(m),
        }))}
        vars={HWASEONG_LIST_VARS}
      />
      <HwaseongLeftNav onHome={() => controller.navigate('home', 'Back')} />
    </>
  );
}
