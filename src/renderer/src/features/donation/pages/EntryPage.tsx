import { useEffect, useRef } from 'react';
import type { Swiper as SwiperClass } from 'swiper';
import { Swiper, SwiperSlide } from 'swiper/react';
import { Autoplay } from 'swiper/modules';
import 'swiper/css';
import { useAppNavigate } from '../hooks/useAppNavigate';
import { useDonationStore } from '../store/donationStore';
import { exitDonationApp } from '../config/navigation';
import { getKioskBridge } from '../utils/kioskBridge';
import { PageBody } from '../components/layout/PageBody';
import { AppHeader } from '../components/AppHeader';
import type { DonationCategory } from '../types';
import ngoIcon from '../assets/entry-ngo.png';
import schoolIcon from '../assets/entry-school.png';
import bannerArrow from '../assets/banner-arrow.svg';
import bannerUniformTryon from '../assets/banner-uniform-tryon.webp';
import bannerSchoolRank from '../assets/banner-school-rank.webp';
import './EntryPage.css';
import { useDonationText } from '../i18n/useDonationText';
import { Lines } from '../i18n/Lines';

/** 하단 featured 캐러셀 슬라이드 (Figma 5896:103080 / 5896:103081)
 *  작은 글씨(eyebrow) 48 Regular #fff, 큰 글씨(title) 80 Bold #bef2ce. */
interface BannerSlide {
  id: string | number;
  /** Donation_* keys */
  eyebrow: string;
  title: string;
  image: string;
}

/** 배너 문구·이미지는 Figma 시안 고정값이다(캠페인 API 연동 아님). */
const BANNERS: BannerSlide[] = [
  {
    // Figma 5896:103080
    id: 'uniform-tryon',
    eyebrow: 'Donation_Entry_Banner1Eyebrow',
    title: 'Donation_Entry_Banner1Title',
    image: bannerUniformTryon,
  },
  {
    // Figma 5896:103081
    id: 'school-rank',
    eyebrow: 'Donation_Entry_Banner2Eyebrow',
    title: 'Donation_Entry_Banner2Title',
    image: bannerSchoolRank,
  },
];

export function EntryPage() {
  const { t } = useDonationText();
  const navigate = useAppNavigate();
  const featuredSwiper = useRef<SwiperClass | null>(null);
  const setDonationCategory = useDonationStore((state) => state.setDonationCategory);

  // 기부 앱 홈으로 돌아온 시점(가드 리다이렉트·미지정 경로 등)에는 결제 완료 전
  // 상태이므로, 키오스크 Monitor 2 에 AI 결과가 남아 있으면 안 된다. 영상으로 되돌린다.
  useEffect(() => {
    getKioskBridge()?.showVideo?.();
  }, []);

  const choose = (category: Exclude<DonationCategory, 'none'>) => {
    setDonationCategory(category);
    navigate(category === 'school' ? '/school' : '/campaigns');
  };

  return (
    <PageBody className="entry-page">
      <AppHeader subtitle={t('Donation_Entry_Subtitle')} showBack onBack={exitDonationApp} />

      <div className="entry-page__hero">
        <h2 className="entry-page__headline">{t('Donation_Entry_Headline')}</h2>
      </div>

      <div className="entry-page__cards">
        <div className="entry-col">
          {/* NGO 흐름은 아직 준비중 — 카드/기부내역 모두 비활성(클릭 불가) */}
          <button
            type="button"
            className="entry-card entry-card--ngo entry-card--disabled"
            disabled
            aria-disabled="true"
          >
            <span className="entry-card__icon">
              <img src={ngoIcon} alt="" className="entry-card__icon-img" />
            </span>
            <span className="entry-card__label">{t('Donation_Entry_NgoLabel')}</span>
            <span className="entry-card__desc">
              <Lines text={t('Donation_Entry_NgoDesc')} />
            </span>
          </button>
          <button
            type="button"
            className="entry-history entry-history--ngo entry-history--disabled"
            disabled
            aria-disabled="true"
          >
            {t('Donation_Common_ViewHistory')}
          </button>
        </div>

        <div className="entry-col">
          <button
            type="button"
            className="entry-card entry-card--school"
            onClick={() => choose('school')}
          >
            <span className="entry-card__icon">
              <img
                src={schoolIcon}
                alt=""
                className="entry-card__icon-img entry-card__icon-img--school"
              />
            </span>
            <span className="entry-card__label">{t('Donation_Entry_SchoolLabel')}</span>
            <span className="entry-card__desc">
              <Lines text={t('Donation_Entry_SchoolDesc')} />
            </span>
          </button>
          <button
            type="button"
            className="entry-history entry-history--school"
            onClick={() => navigate('/school-wall')}
          >
            {t('Donation_Common_ViewHistory')}
          </button>
        </div>
      </div>

      <div className="entry-page__featured">
        <Swiper
          className="entry-featured-swiper"
          modules={[Autoplay]}
          onSwiper={(swiper) => {
            featuredSwiper.current = swiper;
          }}
          slidesPerView={1}
          rewind
          speed={600}
          autoplay={{ delay: 5000, disableOnInteraction: false }}
        >
          {BANNERS.map((banner) => (
            <SwiperSlide key={banner.id} className="entry-featured-slide">
              {/* 배너는 안내 문구 노출용 — 클릭 동작 없음(좌우 화살표만 넘김) */}
              <div className="entry-page__featured-hit">
                <img src={banner.image} alt="" className="entry-page__featured-bg-img" />
                <div className="entry-page__featured-overlay">
                  <p className="entry-page__featured-eyebrow">{t(banner.eyebrow)}</p>
                  <p className="entry-page__featured-title">
                    <Lines text={t(banner.title)} />
                  </p>
                </div>
              </div>
            </SwiperSlide>
          ))}
        </Swiper>
        <button
          type="button"
          className="entry-page__featured-nav entry-page__featured-nav--prev"
          onClick={() => featuredSwiper.current?.slidePrev()}
          aria-label={t('Donation_Entry_PrevBanner')}
        >
          <img src={bannerArrow} alt="" className="entry-page__featured-nav-icon" />
        </button>
        <button
          type="button"
          className="entry-page__featured-nav entry-page__featured-nav--next"
          onClick={() => featuredSwiper.current?.slideNext()}
          aria-label={t('Donation_Entry_NextBanner')}
        >
          <img src={bannerArrow} alt="" className="entry-page__featured-nav-icon" />
        </button>
      </div>

      <p className="entry-page__note">{t('Donation_Common_Note')}</p>
    </PageBody>
  );
}
