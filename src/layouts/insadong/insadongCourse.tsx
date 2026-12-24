import type { CSSProperties } from 'react';
import { iconUrl } from '@renderer/assets/icons/insadong';
import { pick, useLang } from '@renderer/lib/i18n';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import {
  shopAddress,
  shopDescription,
  shopImages,
  shopName,
  shopSecondCategory,
} from '@renderer/lib/shops';
import type { CourseFrameProps, CourseSite } from '@layouts/components/course/courseSite';
import { InsadongHeader } from './InsadongHeader';
import { InsadongLeftNav } from './InsadongLeftNav';
import bf from './barrierFree.module.css';
import styles from './InsadongAiDetail.module.css';
import { BannerSlot } from '@layouts/components/BannerSlot';

/** No box: it only carries variables. */
const CONTENTS: CSSProperties = { display: 'contents' };

/** The id, not a localized string: screenTitle maps it to MainButton_AI. */
const TITLE = '‘인사’ 뭐하지 (AI 검색)';

function InsadongCourseFrame({
  controller,
  subtitle,
  strongSubtitle,
  onBack,
  showBanner = false,
  children,
}: CourseFrameProps): JSX.Element {
  const lang = useLang();
  const goHome = (): void => controller.navigate('home', 'Back');
  const bg = iconUrl('bg');
  const banner = iconUrl('banner-kioskmall');
  const lowReach = useAccessibilityStore((s) => s.lowReach);

  // BarrierShell has dropped the page by the bar; with the banner it drops by its 573 too.
  return (
    <div className={lowReach && showBanner ? bf.shiftBanner : undefined} style={CONTENTS}>
      {bg && <img className={styles.bg} src={bg} alt="" draggable={false} />}
      <InsadongHeader
        title={TITLE}
        subtitle={subtitle}
        strongSubtitle={strongSubtitle}
        onHome={goHome}
        onBack={onBack}
      />
      {children}
      <InsadongLeftNav onHome={goHome} onBack={onBack} />
      {showBanner && (
        <BannerSlot
          src={banner}
          onClick={() => controller.navigate('search', '검색')}
          label={pick({ ko: '상점 검색', en: 'Search shops' }, lang)}
        />
      )}
    </div>
  );
}

/** 인사동's 뭐하지. Label colours are Figma 7519:74960: food pink, 미술관 blue, shopping brown. */
export const INSADONG_COURSE: CourseSite = {
  Frame: InsadongCourseFrame,
  joyBases: [
    { base: '인사 뭐먹지', color: '#f59993' },
    { base: '인사동 미술관', color: '#6375bf' },
    { base: '인사 뭐사지', color: '#c89b7b' },
  ],
  drinks: ['카페', '전통차', '막걸리', '전통주'],
  themePicks: {
    nature: ['고미술', '역사유적지', '전시관', '필방'],
    food: ['한식', '한정식', '전통차', '카페'],
    shop: ['공예품', '수제도장', '기념품', '한복'],
    family: ['전시관', '분식', '기념품', '수제도장'],
  },
  noImage: iconUrl('noimage'),
  stopDetail: (shop, lang, category) => ({
    from: 'ai_result',
    shopId: shop.id,
    title: 'AI 추천',
    name: shopName(shop, lang),
    category: shopSecondCategory(shop, lang) || category,
    photos: shopImages(shop),
    address: shopAddress(shop, lang),
    hours: shop.openTime ?? '',
    phone: shop.tel ?? '',
    description: shopDescription(shop, lang),
    tags: '',
    rating: shop.naverRating != null ? String(shop.naverRating) : '',
    instagram: '',
    blogReviews: shop.naverLink ?? '',
    route: shop.route ?? null,
  }),
};
