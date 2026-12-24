import type { CSSProperties } from 'react';
import { screenTitle, useLang } from '@renderer/lib/i18n';
import type { CourseFrameProps, CourseSite } from '@layouts/components/course/courseSite';
import { HyehwaPageFrame } from './HyehwaPageFrame';
import { HYEHWA_LISTS, HYEHWA_SIGHTS, NO_IMAGE, hyehwaShopDetail } from './hyehwaShops';

/** Title id (lib/i18n TITLE_KEYS) of 뭐하지 and the 상세 opened from its route. */
const TITLE = "'혜화' 뭐하지";

/** The course screens' two pale tints, in 혜화's light green. No box: it only carries variables. */
const COLOURS = {
  display: 'contents',
  '--course-tabs': 'var(--kiosk-secondary)',
  '--course-rail': 'var(--kiosk-secondary)',
} as CSSProperties;

function HyehwaCourseFrame({
  controller,
  subtitle,
  strongSubtitle,
  onBack,
  showBanner = false,
  children,
}: CourseFrameProps): JSX.Element {
  const lang = useLang();
  return (
    <HyehwaPageFrame
      controller={controller}
      title={screenTitle(TITLE, lang)}
      subtitle={subtitle}
      strongSubtitle={strongSubtitle}
      onBack={onBack}
      showBanner={showBanner}
    >
      <div style={COLOURS}>{children}</div>
    </HyehwaPageFrame>
  );
}

/** 혜화's 뭐하지: 인사동's screens and API, with the 혜화 catalogue's categories. */
export const HYEHWA_COURSE: CourseSite = {
  Frame: HyehwaCourseFrame,
  joyBases: [
    { base: HYEHWA_LISTS.eat.baseCategory, color: '#f59993' },
    { base: HYEHWA_SIGHTS.baseCategory, color: '#6375bf' },
    { base: HYEHWA_LISTS.shop.baseCategory, color: '#c89b7b' },
  ],
  drinks: ['카페/디저트', '술집'],
  themePicks: {
    nature: ['역사유적지', '전시관/미술관', '카페/디저트'],
    food: ['한식', '양식', '카페/디저트', '소품/생활용품'],
    shop: ['공방/공예', '소품/생활용품', '서점/문구', '잡화/액세서리'],
    family: ['연극 극장', '놀거리', '분식', '사진관/포토부스'],
  },
  noImage: NO_IMAGE,
  stopDetail: (shop, lang) => ({ ...hyehwaShopDetail(shop, lang, 'ai_result'), title: TITLE }),
};
