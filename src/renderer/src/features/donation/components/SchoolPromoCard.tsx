import './SchoolPromoCard.css';
import { useDonationText } from '../i18n/useDonationText';
import { Lines } from '../i18n/Lines';

/** 교복 나눔 과정 스텝 (Figma 5951:75858) */
const STEPS = [
  'Donation_Promo_StepSchool',
  'Donation_Promo_StepTryOn',
  'Donation_Promo_StepDonate',
  'Donation_Promo_StepSavePhoto',
  'Donation_Promo_StepSupport',
];

/**
 * 후배에게 교복 사주기 안내 카드 (Figma 5951:76052 / 5930:46802).
 *
 * 학교 선택 화면 본문에 항상 노출되는 안내 카드. 초록 강조 타이틀 + 교복 나눔
 * 과정 일러스트(교복 착용 → 기부 → 전달) + 단계 뱃지 + 설명문으로 구성되며,
 * 2160px 키오스크 좌표계에 Figma 값 그대로 배치한다.
 */
export function SchoolPromoCard() {
  const { t } = useDonationText();
  return (
    <div className="school-promo" data-node-id="5951:76052">
      {/* 타이틀 — Figma 5930:46789, 초록 Bold 80, line-height 110, 중앙 */}
      <p className="school-promo__title">
        <Lines text={t('Donation_Promo_Title')} />
      </p>

      {/* 과정 일러스트 — 교복 착용 → 기부 → 전달 (Figma 5951:75825/75836/75843) */}
      <img
        className="school-promo__img school-promo__img--wear"
        src="/icons/image 181.png"
        alt={t('Donation_Promo_StepTryOn')}
      />
      <img
        className="school-promo__arrow school-promo__arrow--1"
        src="/icons/Polygon 13.png"
        alt=""
        aria-hidden
      />
      <img
        className="school-promo__img school-promo__img--donate"
        src="/icons/image 489.png"
        alt={t('Donation_Promo_StepDonate')}
      />
      <img
        className="school-promo__arrow school-promo__arrow--2"
        src="/icons/Polygon 13.png"
        alt=""
        aria-hidden
      />
      <img
        className="school-promo__img school-promo__img--give"
        src="/icons/image 185.png"
        alt={t('Donation_Promo_AltGive')}
      />

      {/* 단계 뱃지 — Figma 5951:75858, 연초록 배경 #e5ffed, Bold 48 검정 */}
      <div className="school-promo__steps">
        {STEPS.map((step, i) => (
          <span key={step} className="school-promo__step">
            {t(step)}
            {i < STEPS.length - 1 && (
              <span className="school-promo__step-arrow" aria-hidden>
                →
              </span>
            )}
          </span>
        ))}
      </div>

      {/* 설명문 — Figma 5930:46791, Regular 40 #999, line-height 70 */}
      <p className="school-promo__body">{t('Donation_Promo_Body')}</p>
    </div>
  );
}
