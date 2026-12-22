import { useInfiniteQuery } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Swiper as SwiperClass } from 'swiper';
import { FreeMode, Grid } from 'swiper/modules';
import { Swiper, SwiperSlide } from 'swiper/react';
import { useAppNavigate } from '../hooks/useAppNavigate';
import { fetchOutfitsPage, type Outfit } from '../api/outfits';
import { AppHeader } from '../components/AppHeader';
import { FooterBanner } from '../components/FooterBanner';
import { IconCamera } from '../components/Icon';
import { PageBody } from '../components/layout/PageBody';
import { useDonationStore } from '../store/donationStore';
import { useTheme } from '../theme/ThemeContext';
import { getCampaignProgressPercent } from '../utils/campaignProgress';
import { getKioskBridge } from '../utils/kioskBridge';
import 'swiper/css';
import 'swiper/css/grid';
import 'swiper/css/free-mode';
import './OutfitSelectionPage.css';
import { donationT, oneLine, useDonationText } from '../i18n/useDonationText';
import { formatCurrency } from '../utils/format';
import { Lines } from '../i18n/Lines';
import { useLanguageStore } from '@renderer/store/languageStore';
import captureGuide from '../assets/outfit-capture-guide.webp';

const PAGE_SIZE = 12;

export function OutfitSelectionPage() {
  const { t, won } = useDonationText();
  const navigate = useAppNavigate();
  const { theme, category } = useTheme();
  const isSchool = category === 'school';
  // NGO flow shows PREMIUM outfits; school flow shows SCHOOL_UNIFORM (교복).
  const outfitType = isSchool ? 'SCHOOL_UNIFORM' : 'PREMIUM';
  const swiperRef = useRef<SwiperClass | null>(null);
  const {
    selectedCampaign,
    paymentMethod,
    donorName,
    skipPhoto,
    setSelectedOutfit,
    setSkipPhoto,
    setCapturedPhotoUrl,
    setPhotoStatus,
  } = useDonationStore();

  const [selected, setSelected] = useState<Outfit | null>(null);
  // 촬영 모달: 버튼 탭 → 즉시 Monitor 2 촬영 트리거 + 안내 팝업. 카운트다운/타이머는
  // Monitor 2가 직접 보여주므로 이 팝업은 안내 이미지만 띄운다.
  const [captureOpen, setCaptureOpen] = useState(false);
  const [greetingMode, setGreetingMode] = useState(false);
  const [captureError, setCaptureError] = useState<string | null>(null);
  // 촬영 진행 중 표식 — 결과/타임아웃 시 한 번만 다음 화면으로 이동시킨다.
  const capturingRef = useRef(false);
  // NGO AI 생성 대기 상한 60초 타이머.
  const aiTimerRef = useRef<number | null>(null);

  // 학교 흐름은 선택한 학교의 교복만 조회한다(학교당 2벌). NGO 흐름은 미지정.
  const schoolId =
    isSchool && selectedCampaign?.organization ? selectedCampaign.organization.id : undefined;

  const { data, isLoading, isError, fetchNextPage, hasNextPage, isFetchingNextPage } =
    useInfiniteQuery({
      queryKey: ['outfits', { status: 'ACTIVE', type: outfitType, pageSize: PAGE_SIZE, schoolId }],
      initialPageParam: 1,
      queryFn: ({ pageParam }) =>
        fetchOutfitsPage({
          pageNum: pageParam,
          pageSize: PAGE_SIZE,
          status: 'ACTIVE',
          type: outfitType,
          schoolId,
        }),
      getNextPageParam: (lastPage) => (lastPage.last ? undefined : lastPage.pageNum + 1),
    });

  const outfits = useMemo(() => data?.pages.flatMap((page) => page.content) ?? [], [data]);

  // Swiper grid는 rows=2일 때 아이템이 rows 이하면 세로 1열로 접힌다.
  // 아이템이 2개 이하이면 1행(가로 나열)로 보여준다.
  const gridRows = isSchool || outfits.length <= 2 ? 1 : 2;
  const singleRow = gridRows === 1;

  useEffect(() => {
    if (!selectedCampaign) {
      navigate('/', { replace: true });
      return;
    }
    // 학교 흐름은 촬영을 먼저 하고 결제/이름은 이후 단계에서 받으므로 사전 가드 생략
    if (isSchool) return;
    if (!paymentMethod) {
      navigate('/payment', { replace: true });
      return;
    }
    if (skipPhoto) {
      navigate('/certificate', { replace: true });
      return;
    }
    if (!donorName.trim()) {
      navigate('/message', { replace: true });
    }
  }, [selectedCampaign, paymentMethod, skipPhoto, donorName, isSchool, navigate]);

  useEffect(() => {
    swiperRef.current?.update();
  }, [outfits.length, isFetchingNextPage]);

  const loadMoreIfNeeded = useCallback(
    (swiper: SwiperClass) => {
      if (!hasNextPage || isFetchingNextPage) return;
      if (swiper.isEnd || swiper.progress > 0.82) {
        fetchNextPage();
      }
    },
    [fetchNextPage, hasNextPage, isFetchingNextPage],
  );

  // Fire the Monitor-2 capture immediately and open the guide popup. We do NOT
  // navigate here — Monitor 2 shows its own 10s timer; once the shot is taken and
  // handed to the AI ('generating' phase) the popup closes and Monitor 1 advances.
  // School → amount, NGO → certificate.
  const triggerCapture = useCallback(
    (mode: 'solo' | 'together') => {
      const bridge = getKioskBridge();
      if (!bridge?.takePhoto) {
        // 비임베드(개발/브라우저): 카메라가 없으므로 곧바로 다음 단계로 진행.
        navigate(isSchool ? '/school-amount' : '/certificate');
        return;
      }
      capturingRef.current = true;
      setCapturedPhotoUrl(null);
      setPhotoStatus('generating');
      // 학교 흐름은 결제 전에 촬영하므로 결제 완료 전까지 Monitor 2 에 결과를
      // 띄우지 않도록 보류를 건다(결제 완료 화면에서 revealPhoto).
      // NGO 흐름은 이미 결제를 마친 뒤라 바로 노출해도 된다.
      bridge.takePhoto({
        mode,
        clothingKey: selected?.outfitCode ?? '',
        holdResult: isSchool,
      });
    },
    [isSchool, navigate, selected, setCapturedPhotoUrl, setPhotoStatus],
  );

  const handlePhoto = useCallback(
    (withGreeting = false) => {
      setSelectedOutfit(selected);
      setSkipPhoto(false);
      setCapturedPhotoUrl(null);
      setGreetingMode(withGreeting);
      setCaptureError(null);
      setCaptureOpen(true);
      triggerCapture(withGreeting ? 'together' : 'solo');
    },
    [selected, setCapturedPhotoUrl, setSelectedOutfit, setSkipPhoto, triggerCapture],
  );

  const retryCapture = useCallback(() => {
    setCaptureError(null);
    triggerCapture(greetingMode ? 'together' : 'solo');
  }, [greetingMode, triggerCapture]);

  const cancelCapture = useCallback(() => {
    capturingRef.current = false;
    if (aiTimerRef.current) window.clearTimeout(aiTimerRef.current);
    getKioskBridge()?.cancelPhoto?.();
    setCaptureOpen(false);
    setCaptureError(null);
    setPhotoStatus('idle');
  }, [setPhotoStatus]);

  // Subscribe to the kiosk photo lifecycle while embedded.
  //  - School: on 'generating' (shot taken) advance to amount; AI runs async.
  //  - NGO: keep the same guide popup showing (no extra spinner) until the AI
  //    result arrives, then go to the certificate. 60s is a safety cap.
  useEffect(() => {
    const bridge = getKioskBridge();
    if (!bridge?.on) return;
    const offProgress = bridge.on('photoProgress', (payload) => {
      const p = payload as { phase?: string };
      if (p.phase !== 'generating' || !capturingRef.current) return;
      if (isSchool) {
        capturingRef.current = false;
        setCaptureOpen(false);
        navigate('/school-amount');
      } else {
        // NGO: leave the popup as-is; wait for the result (max 60s), then go.
        if (aiTimerRef.current) window.clearTimeout(aiTimerRef.current);
        aiTimerRef.current = window.setTimeout(() => {
          capturingRef.current = false;
          setCaptureOpen(false);
          navigate('/certificate');
        }, 60000);
      }
    });
    const offResult = bridge.on('photoResult', () => {
      if (!capturingRef.current || isSchool) return;
      capturingRef.current = false;
      if (aiTimerRef.current) window.clearTimeout(aiTimerRef.current);
      setCaptureOpen(false);
      navigate('/certificate');
    });
    const offError = bridge.on('photoError', (payload) => {
      if (!capturingRef.current) return;
      capturingRef.current = false;
      if (aiTimerRef.current) window.clearTimeout(aiTimerRef.current);
      const message = (payload as { message?: string }).message;
      // Read the language at failure time so this camera effect never re-subscribes on it.
      setCaptureError(
        message ||
          donationT('Donation_Outfit_CaptureFailed', useLanguageStore.getState().currentLanguage),
      );
    });
    return () => {
      offProgress();
      offResult();
      offError();
      if (aiTimerRef.current) window.clearTimeout(aiTimerRef.current);
    };
  }, [isSchool, navigate]);

  if (!selectedCampaign) return null;

  // 촬영 버튼(혼자 찍기 / WITH '인사')은 의상을 골라야 활성화된다(학교·NGO 공통).
  const canTakePhoto = Boolean(selected) && !isLoading && !isError;

  return (
    <PageBody
      className={`outfit-page${isSchool ? ' outfit-page--school' : ''}${singleRow && !isSchool ? ' outfit-page--onerow' : ''}${captureOpen ? ' outfit-page--modal' : ''}`}
      scroll={false}
    >
      {/* 학교: 안내문이 헤더 서브타이틀(★ 회색)로 올라간다 (Figma I5535:18443;1233:2178) */}
      <AppHeader
        subtitle={isSchool ? t('Donation_Outfit_SchoolSubtitle') : undefined}
        backTo={isSchool ? '/school-detail' : undefined}
      />

      <div className="outfit-body">
        {isSchool ? (
          /* 촬영 안내 — Figma 5535:18468: 테마색 Bold 55, 2줄, 중앙 정렬.
             NOTE: `.outfit-guide` 는 촬영 팝업 딤 오버레이라 이름이 겹치면 안 된다. */
          <p className="outfit-shot-guide" style={{ color: theme.primary }}>
            <Lines text={t('Donation_Outfit_ShotGuide')} />
          </p>
        ) : (
          <div className="outfit-intro">
            <h2 className="outfit-intro__title" style={{ color: theme.primary }}>
              {t('Donation_Outfit_NgoTitle')}
            </h2>
            <p className="outfit-intro__desc">
              <span className="outfit-intro__star" aria-hidden>
                ★
              </span>
              <span>{oneLine(t('Donation_Outfit_ShotGuide'))}</span>
            </p>
          </div>
        )}

        {isLoading && <p className="outfit-status">{t('Donation_Outfit_Loading')}</p>}
        {isError && (
          <p className="outfit-status outfit-status--error">{t('Donation_Outfit_LoadFailed')}</p>
        )}

        {!isLoading && !isError && outfits.length > 0 && (
          <div className="outfit-swiper-wrap">
            <Swiper
              className="outfit-swiper"
              modules={[Grid, FreeMode]}
              onSwiper={(swiper) => {
                swiperRef.current = swiper;
              }}
              onSlideChange={loadMoreIfNeeded}
              onReachEnd={loadMoreIfNeeded}
              onProgress={loadMoreIfNeeded}
              slidesPerView="auto"
              grid={{ rows: gridRows, fill: 'row' }}
              spaceBetween={104}
              freeMode={{ enabled: true, momentum: true, momentumRatio: 0.85 }}
              simulateTouch
              allowTouchMove
              touchStartPreventDefault={false}
              resistance
              resistanceRatio={0.65}
              watchOverflow={false}
              role="list"
            >
              {outfits.map((outfit) => {
                const isSelected = selected?.id === outfit.id;
                return (
                  <SwiperSlide key={outfit.id} className="outfit-slide">
                    <button
                      type="button"
                      className={`outfit-card${isSelected ? ' outfit-card--on' : ''}`}
                      style={isSelected ? { borderColor: theme.primary } : undefined}
                      role="listitem"
                      onClick={() => setSelected(isSelected ? null : outfit)}
                      aria-pressed={isSelected}
                    >
                      <img
                        className="outfit-card__img"
                        src={outfit.imageUrl}
                        alt={outfit.name}
                        loading="lazy"
                        decoding="async"
                        draggable={false}
                      />
                    </button>
                  </SwiperSlide>
                );
              })}
              {isFetchingNextPage && (
                <SwiperSlide className="outfit-slide">
                  <div className="outfit-loading">{t('Donation_Outfit_LoadingMore')}</div>
                </SwiperSlide>
              )}
            </Swiper>
          </div>
        )}

        {!isLoading && !isError && outfits.length === 0 && (
          <p className="outfit-empty">{t('Donation_Outfit_Empty')}</p>
        )}
      </div>

      <div className="outfit-actions">
        <button
          type="button"
          className="outfit-action"
          style={selected ? { backgroundColor: theme.primary } : undefined}
          onClick={() => handlePhoto(false)}
          disabled={!canTakePhoto}
        >
          <IconCamera size={68} aria-hidden />
          <span>{t('Donation_Outfit_Solo')}</span>
        </button>
        <button
          type="button"
          className="outfit-action"
          style={selected ? { backgroundColor: theme.primary } : undefined}
          onClick={() => handlePhoto(true)}
          disabled={!canTakePhoto}
        >
          <IconCamera size={68} aria-hidden />
          <span>{t('Donation_Outfit_WithInsa')}</span>
        </button>
      </div>

      {/* 모금 현황 — Figma 5659:96261~96270 (학교 흐름: 촬영 대기 중 기부 정보 노출) */}
      {isSchool && (
        <div className="outfit-donation">
          <div className="outfit-funding">
            <p className="outfit-funding__label" style={{ color: theme.primary }}>
              {t('Donation_Common_FundingStatus')}
            </p>
            <div className="outfit-funding__bar">
              <div
                className="outfit-funding__fill"
                style={{
                  width: `${getCampaignProgressPercent(selectedCampaign.accumulatedAmount, selectedCampaign.targetAmount)}%`,
                  backgroundColor: theme.primary,
                }}
              />
            </div>
            <p className="outfit-funding__amount" style={{ color: theme.primary }}>
              {formatCurrency(selectedCampaign.accumulatedAmount)} /{' '}
              {won(selectedCampaign.targetAmount)}
            </p>
          </div>

          <p className="outfit-donation__stats">
            {t('Donation_Common_Stats', {
              participants: selectedCampaign.participantCount ?? 0,
              beneficiaries: selectedCampaign.studentCount ?? 0,
            })}
          </p>
        </div>
      )}

      <FooterBanner />

      {captureOpen && (
        <div className="outfit-guide" role="dialog" aria-modal="true">
          <img
            className="outfit-guide__img"
            src={captureGuide}
            alt={t('Donation_Outfit_GuideAlt')}
          />

          {captureError && (
            <div className="outfit-capture__error">
              <p className="outfit-capture__error-text">{captureError}</p>
              <div className="outfit-capture__error-actions">
                <button
                  type="button"
                  className="outfit-capture__btn outfit-capture__btn--ghost"
                  onClick={cancelCapture}
                >
                  {t('Donation_Common_Close')}
                </button>
                <button
                  type="button"
                  className="outfit-capture__btn"
                  style={{ backgroundColor: theme.primary }}
                  onClick={retryCapture}
                >
                  {t('Donation_Common_Retry')}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </PageBody>
  );
}
