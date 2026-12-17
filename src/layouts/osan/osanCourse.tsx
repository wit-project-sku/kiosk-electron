import type { CSSProperties } from 'react';
import { osanIconUrl } from '@renderer/assets/icons/osan';
import { pick, useLang, type Lang } from '@renderer/lib/i18n';
import { sheetText } from '@renderer/lib/loc';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import type { CourseFrameProps, CourseSite } from '@layouts/components/course/courseSite';
import { OsanHeader } from './OsanHeader';
import { OsanLeftNav } from './OsanLeftNav';
import { OsanPageBg } from './OsanPageBg';
import { OSAN_LISTS } from './osanLists';
import { osanShopDetail } from './osanShopDetail';
import styles from './osanCourse.module.css';

const SEARCH_LABEL = {
  ko: '상점 검색',
  en: 'Search shops',
  ja: '店舗検索',
  zh: '搜索店铺',
  vi: 'Tìm cửa hàng',
  th: 'ค้นหาร้านค้า',
  ru: 'Поиск магазинов',
  id: 'Cari toko',
};

/** Localization_Osaek JEONGI_Todo_Title; the frame's Korean title as the fallback. */
export const osanAiTitle = (lang: Lang): string =>
  sheetText('JEONGI_Todo_Title', lang, { ko: '‘정이’ 뭐하지' });

/** No box: it only carries variables. */
const VARS = {
  display: 'contents',
  '--course-font': "'Pretendard', var(--kiosk-font, sans-serif)",
  '--course-tabs': 'var(--kiosk-secondary)',
  // 7812:110989 — a dashed line down the route.
  '--course-rail':
    'repeating-linear-gradient(to bottom, var(--kiosk-primary) 0 20px, transparent 20px 40px)',
  // OsanKiosk moves the result down as a whole in ♿.
  '--course-foot': 'var(--osan-mode-push, 0px)',
} as CSSProperties;
/** ♿ questions: everything under the header follows it down. */
const VARS_LOW = { ...VARS, '--insa-header-shift': '719px' } as CSSProperties;

function OsanCourseFrame({
  controller,
  subtitle,
  strongSubtitle,
  onBack,
  showBanner = false,
  children,
}: CourseFrameProps): JSX.Element {
  const lang = useLang();
  const lowReach = useAccessibilityStore((s) => s.lowReach);
  const goHome = (): void => controller.navigate('home', 'Back');
  /* The questions have ♿ frames of their own (7878:44658 / 45935 / 44811); the result does not. */
  const low = lowReach && controller.screen === 'ai_search';
  const banner = osanIconUrl('banner-course');
  const header = (
    <OsanHeader
      title={osanAiTitle(lang)}
      subtitle={subtitle}
      strongSubtitle={strongSubtitle}
      onHome={goHome}
      onBack={onBack}
    />
  );

  return (
    <>
      <OsanPageBg />
      {low ? <div className={styles.lowHeader}>{header}</div> : header}
      <div style={low ? VARS_LOW : VARS}>{children}</div>
      <OsanLeftNav onHome={goHome} onBack={onBack} />
      {banner && showBanner && (
        <button
          type="button"
          className={low ? `${styles.banner} ${styles.bannerLow}` : styles.banner}
          onClick={() => controller.navigate('search', '검색')}
          aria-label={pick(SEARCH_LABEL, lang)}
        >
          <img src={banner} alt="" draggable={false} />
        </button>
      )}
    </>
  );
}

/** 오색시장's 뭐하지 (Figma 7812:110430 · 110570 · 110989). */
export const OSAN_COURSE: CourseSite = {
  Frame: OsanCourseFrame,
  subtitleKey: 'JEONGI_Todo_Subtitle1',
  startNoteKey: 'JEONGI_Todo_Subtitle1-1',
  joyBases: [
    { base: OSAN_LISTS.eat.baseCategory, color: '#f59993' },
    { base: OSAN_LISTS.shop.baseCategory, color: '#81caa8' },
    { base: OSAN_LISTS.lodging.baseCategory, color: '#c89b7b' },
  ],
  drinks: ['카페/제과'],
  /*
   * The product spec's lists (2026-10-19), with their numbers: the 관광명소 categories (자연/공원 ·
   * 역사/유적 · 문화/예술 · 체험/놀이) are no 즐길 거리 tiles, and they are what brings the sights
   * 1–6 km out into a course.
   */
  themePicks: {
    nature: ['2-역사/유적', '1-자연/공원'],
    food: ['2-한식', '1-카페/제과', '3-분식', '5-족발/만두', '3-문화/예술'],
    shop: ['4-의류', '6-패션잡화', '7-생활용품', '3-건강'],
    family: ['4-체험/놀이', '1-자연/공원', '3-분식', '1-카페/제과'],
  },
  noImage: osanIconUrl('noimage'),
  stopDetail: (shop, lang, category) => {
    const item = osanShopDetail(shop, lang, 'ai_result', 'AI 추천', osanIconUrl('noimage'));
    return { ...item, category: item.category || category, route: shop.route ?? null };
  },
  asksTransport: true,
  bareParty: true,
  lowTwoPages: true,
  themeRefresh: true,
  chainStops: true,
};
