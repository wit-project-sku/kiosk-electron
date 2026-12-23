/**
 * 혜화's 네비게이션 메뉴 rows (Figma nav 10518:94898 · 혜화): HOME, then the home's buttons in Figma's
 * order. Each row reads the same sheet rows as its home button (hyehwaHomeCopy.ts) and behaves as it
 * does: a home button that is drawn but inert (연극 안내, 위드마켓, 안녕 '혜화', 혜화 이벤트,
 * 교통안내) is a disabled row until its screen is linked on the home.
 */
import { useMemo } from 'react';
import type { KioskController } from '@renderer/hooks/useKioskController';
import { useLanguageStore } from '@renderer/store/languageStore';
import type { NavMenuItem } from '@layouts/components/navMenu/NavMenu';
import { homeMenuItem, restroomSub, sheetCopy } from '@layouts/components/navMenu/commonRows';
import {
  FILLME_LABEL,
  GRID_TILES,
  QUICK_CARDS,
  RESTROOM_LABEL,
  hyehwaText,
  tileLabel,
  tileScreenTitle,
  type HomeItem,
} from './hyehwaHomeCopy';

/** 스마트 헬스케어's description (Figma: 손톱으로 건강체크) — the home has no sub line for it. */
const FILLME_SUB = {
  ko: '손톱으로 건강체크',
  en: 'Nail health check',
  ja: '爪で健康チェック',
  zh: '指甲健康检查',
  vi: 'Khám móng',
  th: 'ตรวจสุขภาพจากเล็บ',
  ru: 'Здоровье по ногтям',
  id: 'Cek kesehatan kuku',
};

/** Grid tiles in Figma's menu order, by sheet key. */
const TILE_ORDER = [
  'MainButton_ToStay',
  'MainButton_ToGallery',
  'MainButton_Theater',
  'MainButton_Here',
  'MainButton_Greeting',
  'MainButton_ToHelp',
] as const;
const TILE_ORDER_2 = [
  'MainButton_Event',
  'MainButton_Transport',
  'MainButton_Donation',
  'MainButton_TaxFree',
] as const;

const tileByKey = (key: string): (typeof GRID_TILES)[number] => {
  const tile = GRID_TILES.find((t) => t.key === key);
  if (!tile) throw new Error(`hyehwaMenu: no home tile ${key}`);
  return tile;
};

const cardByKey = (key: (typeof QUICK_CARDS)[number]['key']): (typeof QUICK_CARDS)[number] =>
  QUICK_CARDS.find((c) => c.key === key) as (typeof QUICK_CARDS)[number];

export function useHyehwaMenuItems(controller: KioskController): NavMenuItem[] {
  const lang = useLanguageStore((s) => s.currentLanguage);
  const { navigate } = controller;

  return useMemo(() => {
    const sub = (it: HomeItem): string => hyehwaText(it.subKey, it.sub, lang);

    const card = (key: (typeof QUICK_CARDS)[number]['key']): NavMenuItem => {
      const c = cardByKey(key);
      const opens = 'opens' in c ? c.opens : undefined;
      return {
        id: c.key,
        title: hyehwaText(c.key, c.label, lang),
        subtitle: sub(c),
        onSelect: opens ? () => navigate(opens, c.label) : () => undefined,
        disabled: !opens,
      };
    };

    const tile = (key: string): NavMenuItem => {
      const t = tileByKey(key);
      const { opens } = t;
      return {
        id: t.key,
        title: tileLabel(t, lang),
        subtitle: sub(t),
        onSelect: opens ? () => navigate(opens, tileScreenTitle(t) ?? t.label) : () => undefined,
        disabled: !opens,
      };
    };

    return [
      homeMenuItem(lang, () => navigate('home', '홈')),
      card('MainButton_AI'),
      card('MainButton_Play'),
      card('MainButton_Story'),
      tile('MainButton_Pick'),
      ...TILE_ORDER.map(tile),
      tile('MainButton_WITH_Market'),
      ...TILE_ORDER_2.map(tile),
      {
        id: 'fillme',
        title: hyehwaText(FILLME_LABEL.key, FILLME_LABEL.ko, lang),
        subtitle: sheetCopy('NavMenu_FillMe_Subtext', FILLME_SUB, lang),
        onSelect: () => navigate('fillme', '필미'),
      },
      {
        id: 'restroom',
        title: hyehwaText(RESTROOM_LABEL.key, RESTROOM_LABEL.ko, lang),
        subtitle: restroomSub(lang),
        onSelect: () => navigate('restroom', '화장실'),
      },
    ];
  }, [lang, navigate]);
}
