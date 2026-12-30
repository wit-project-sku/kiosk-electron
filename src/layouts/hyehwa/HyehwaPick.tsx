import { useLayoutEffect, useRef } from 'react';
import type { KioskController } from '@renderer/hooks/useKioskController';
import { hyehwaIconUrl } from '@renderer/assets/icons/hyehwa';
import { osanIconUrl } from '@renderer/assets/icons/osan';
import { screenTitle, useLang } from '@renderer/lib/i18n';
import { t } from '@renderer/lib/loc';
import {
  shopAddress,
  shopCategoryLabel,
  shopDescription,
  shopImages,
  shopName,
} from '@renderer/lib/shops';
import { ui } from '@renderer/lib/uiText';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { useAiStore } from '@renderer/store/aiStore';
import { useDetailStore } from '@renderer/store/detailStore';
import type { Shop } from '@shared/types/shop';
import { CourseCard } from '@layouts/components/course/CourseCard';
import { CUSTOM_SECTION, courseText } from '@layouts/components/course/courseCopy';
import type { ThemeKey } from '@layouts/components/course/courseThemes';
import { PlaceCard } from '@layouts/components/shops/PlaceCard';
import { HyehwaPageFrame } from './HyehwaPageFrame';
import { useHyehwaPicks, usePickStore } from './hyehwaPicks';
import { HYEHWA_PICK, hyehwaShopDetail } from './hyehwaShops';
import { pageSubtitle } from './pageSubtitle';
import styles from './HyehwaPick.module.css';

/** The two cards: each opens the questions of one of 뭐하지's 추천코스. */
const COURSES: readonly { theme: ThemeKey; titleKey: string; art: string | undefined }[] = [
  { theme: 'food', titleKey: 'Pick_Eat', art: hyehwaIconUrl('pick-eat') },
  { theme: 'shop', titleKey: 'Pick_Shop', art: hyehwaIconUrl('pick-shop') },
];

/** Photos drawn on a card. */
const CARD_PHOTOS = 2;

/** '혜화' 꿀Pick (시안 2026-12-30): 뭐먹지 and 뭐사지 as courses, then ten places at random. */
export function HyehwaPick({ controller }: { controller: KioskController }): JSX.Element {
  const { navigate } = controller;
  const lang = useLang();
  const lowReach = useAccessibilityStore((s) => s.lowReach);
  const openThemeFrom = useAiStore((s) => s.openThemeFrom);
  const setDetail = useDetailStore((s) => s.setItem);
  const picks = useHyehwaPicks();
  const scrollRef = useRef<HTMLDivElement>(null);
  const { scrollTop, leaveAt } = usePickStore.getState();

  const drawn = picks.length > 0;
  useLayoutEffect(() => {
    if (drawn) scrollRef.current?.scrollTo({ top: usePickStore.getState().scrollTop });
  }, [drawn]);

  const openCourse = (theme: ThemeKey): void => {
    openThemeFrom(theme, 'eat');
    navigate('ai_search', '뭐하지');
  };

  const openDetail = (shop: Shop): void => {
    leaveAt(scrollRef.current?.scrollTop ?? scrollTop);
    setDetail(hyehwaShopDetail(shop, lang, 'eat'));
    navigate('detail', `${HYEHWA_PICK.title} 상세`);
  };

  return (
    <HyehwaPageFrame
      controller={controller}
      title={screenTitle(HYEHWA_PICK.title, lang)}
      subtitle={pageSubtitle(HYEHWA_PICK.title, lang)}
      promo={{
        src: osanIconUrl('banner-course'),
        label: ui('searchShops', lang),
        onClick: () => navigate('search', '검색'),
      }}
    >
      <div className={`${styles.page} ${lowReach ? styles.pageLow : ''}`}>
        <p className={styles.notice}>*{t('Pick_Notice', lang)}</p>
        <div ref={scrollRef} className={styles.scroll}>
          <h2 className={styles.label}>
            <span className={styles.bar} />
            {courseText('My_Course_Section', lang, CUSTOM_SECTION)}
          </h2>
          <div className={styles.courses}>
            {COURSES.map(({ theme, titleKey, art }) => (
              <CourseCard
                key={theme}
                art={art}
                title={t(titleKey, lang)}
                onClick={() => openCourse(theme)}
              />
            ))}
          </div>

          <h2 className={`${styles.label} ${styles.labelPicks}`}>
            <span className={styles.bar} />
            {t('Pick_Recommended', lang)}
          </h2>
          <div className={styles.picks}>
            {picks.map((shop) => (
              <PlaceCard
                key={shop.id}
                stacked
                name={shopName(shop, lang)}
                category={shopCategoryLabel(shop, lang)}
                address={shopAddress(shop, lang)}
                line={shopDescription(shop, lang)}
                photos={shopImages(shop).slice(0, CARD_PHOTOS)}
                onOpen={() => openDetail(shop)}
              />
            ))}
          </div>
        </div>
      </div>
    </HyehwaPageFrame>
  );
}
