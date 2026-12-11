import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { isAlreadySavedError } from '../utils/donationErrors';
import { useAppNavigate } from '../hooks/useAppNavigate';
import { PageBody } from '../components/layout/PageBody';
import { AppHeader } from '../components/AppHeader';
import { FooterBanner } from '../components/FooterBanner';
import { useDonationStore } from '../store/donationStore';
import { useTheme } from '../theme/ThemeContext';
import { buildMobileCertificateUrl } from '../utils/mobileCertificateUrl';
import { submitCurrentDonation } from '../utils/buildSubmitPayload';
import schoolEmblem from '../assets/school-emblem.png';
import './SchoolCertificatePage.css';
import { useDonationText } from '../i18n/useDonationText';

/** YYYY.MM.DD */
function formatDot(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}.${m}.${d}`;
}

/**
 * 학교 기부증서/기부한컷 결과 화면 (Figma 5659:96278).
 * 합성 사진 + 졸업연도/이름/날짜 + QR + 저장하기 / 기부내역보기.
 */
export function SchoolCertificatePage() {
  const { t, pick } = useDonationText();
  const navigate = useAppNavigate();
  const { theme } = useTheme();
  const queryClient = useQueryClient();
  const {
    selectedCampaign,
    amount,
    donorName,
    donorPhone,
    graduationYear,
    capturedPhotoUrl,
    sharePhotoUrl,
    photoStatus,
    submittedRecordId,
    setSubmittedRecordId,
    setCapturedPhotoUrl,
  } = useDonationStore();
  const [qrOpen, setQrOpen] = useState(false);

  const submitMutation = useMutation({
    mutationFn: () => {
      const state = useDonationStore.getState();
      return submitCurrentDonation(state);
    },
    onSuccess: (record) => {
      setSubmittedRecordId(-1);
      if (record.imageUrl) setCapturedPhotoUrl(record.imageUrl);
      queryClient.invalidateQueries({ queryKey: ['schoolWallEntries'] });
    },
    onError: (error) => {
      if (isAlreadySavedError(error)) {
        setSubmittedRecordId(-1);
        queryClient.invalidateQueries({ queryKey: ['schoolWallEntries'] });
      }
    },
  });

  useEffect(() => {
    if (!selectedCampaign) navigate('/', { replace: true });
  }, [selectedCampaign, navigate]);

  if (!selectedCampaign) return null;

  const hasPhoto = Boolean(capturedPhotoUrl);
  // 사진이 없으면 기본 이미지를 채우지 않는다 — 어두운 배경 + 학교 엠블럼만 노출.
  // 엠블럼은 선택한 학교의 로고(SchoolDto.logoImageUrl)를 쓰고, 없는 학교는 기본 엠블럼.
  const schoolLogo = selectedCampaign.logoUrl ?? schoolEmblem;
  const displayName = donorName || t('Donation_Common_GiverDefault');
  const isSaved = submittedRecordId != null || submitMutation.isSuccess;
  const photoPending = photoStatus === 'generating' && !capturedPhotoUrl;

  const handleSave = () => {
    if (submitMutation.isPending || photoPending) return;
    if (isSaved) {
      setQrOpen(true);
      return;
    }
    submitMutation.mutate(undefined, {
      onSuccess: () => setQrOpen(true),
      onError: (error) => {
        if (isAlreadySavedError(error)) setQrOpen(true);
      },
    });
  };

  const handleHistory = () => {
    if (isSaved) {
      navigate('/school-wall');
      return;
    }
    submitMutation.mutate(undefined, {
      onSuccess: () => navigate('/school-wall'),
      onError: (error) => {
        if (isAlreadySavedError(error)) navigate('/school-wall');
      },
    });
  };

  // 합성 사진 + 기부 정보를 담은 모바일 증서 링크 → QR 로 발급.
  //
  // 사진 링크 우선순위: 저장하기(submit) 로 우리 백엔드에 올린 이미지(imageUrl)를
  // 먼저 쓴다 — 증서는 우리 도메인의 자산이므로 키오스크 이미지 호스트의 수명에
  // 기대면 안 된다. 저장 성공 시 onSuccess 가 capturedPhotoUrl 을 그 imageUrl 로
  // 바꿔 두므로(:67) 여기서 http(s) 이면 그게 곧 백엔드 링크다.
  // 아직 저장 전이면 capturedPhotoUrl 은 data: 바이트 → 키오스크 공개 링크로 폴백.
  const savedImageUrl = /^https?:\/\//i.test(capturedPhotoUrl ?? '') ? capturedPhotoUrl : null;
  const qrValue = buildMobileCertificateUrl({
    amount,
    date: formatDot(new Date()).replace(/\./g, '-'),
    name: displayName,
    phone: donorPhone,
    photoUrl: savedImageUrl ?? sharePhotoUrl,
  });

  return (
    <PageBody className="school-certificate" scroll={false}>
      {/* 뒤로 버튼은 다른 화면처럼 보이되 클릭 불가(완료 화면).
          감사문은 Figma 5843:87975 기준 헤더 ★서브타이틀(#909090) 자리다. */}
      <AppHeader backStatic subtitle={t('Donation_SchoolCert_Thanks')} />

      <div className="sc2-body">
        {/* 합성 사진 카드 — Figma 5843:87972: 1074.5×1910.25, radius 38.
            사진 있음 → 사진으로 채움 / 없음 → 어두운 배경 + 학교 엠블럼 크게 중앙
            (Figma 5843:88007, 469×460). 하단 오버레이는 두 경우 모두 노출한다. */}
        <div className={`sc2-photo${hasPhoto ? '' : ' sc2-photo--empty'}`}>
          {hasPhoto ? (
            <img
              className="sc2-photo__img"
              src={capturedPhotoUrl ?? ''}
              alt={t('Donation_Common_PhotoAlt')}
            />
          ) : (
            schoolLogo && <img className="sc2-photo__emblem" src={schoolLogo} alt="" />
          )}
          {/* 하단 오버레이 — Figma 5843:87973: rgba(0,0,0,.5) h161 */}
          <div className="sc2-photo__overlay">
            {/* 학교 로고 — 기부한컷 벽 상세(.swd-photo__badge)와 같은 규칙·크기.
                로고 없는 학교는 배지를 아예 그리지 않는다(빈 이미지 아이콘 방지). */}
            {selectedCampaign.logoUrl && (
              <img className="sc2-photo__badge" src={selectedCampaign.logoUrl} alt="" />
            )}
            {/* Figma 5843:88006 "원화여고 25회 졸업" — 학교명 + 졸업연도.
                (Figma 의 "N회"(기수)는 수집 데이터에 없어 졸업연도로 표기) */}
            <span className="sc2-photo__caption">
              {pick(selectedCampaign.titleI18n, selectedCampaign.title)}
              {graduationYear
                ? ` ${t('Donation_SchoolCert_GradYear', { year: graduationYear })}`
                : ''}
            </span>
          </div>
        </div>

        {/* 날짜 · 이름 — Figma 5535:19843/19845 */}
        <div className="sc2-meta">
          <span className="sc2-meta__line" />
          <span className="sc2-meta__date">{formatDot(new Date())}</span>
          <span className="sc2-meta__name">{displayName}</span>
          <span className="sc2-meta__line" />
        </div>

        {/* QR + 액션 — Figma 5659:95750 */}
        <div className="sc2-actions">
          <button
            type="button"
            className="sc2-qr"
            style={{ borderColor: theme.primary }}
            onClick={() => setQrOpen(true)}
            aria-label={t('Donation_Common_QrEnlarge')}
          >
            <QRCodeSVG
              value={qrValue}
              size={160}
              bgColor="#FFFFFF"
              fgColor="#000000"
              level="M"
              marginSize={0}
            />
          </button>
          <span className="sc2-arrow" style={{ color: theme.primary }} aria-hidden>
            ←
          </span>
          <button
            type="button"
            className="sc2-action sc2-action--save"
            style={{ backgroundColor: theme.primary }}
            onClick={handleSave}
            disabled={submitMutation.isPending || photoPending}
          >
            {t(
              submitMutation.isPending
                ? 'Donation_Common_Saving'
                : photoPending
                  ? 'Donation_Common_Generating'
                  : 'Donation_Common_Save',
            )}
          </button>
          <button
            type="button"
            className="sc2-action sc2-action--history"
            onClick={handleHistory}
            disabled={submitMutation.isPending || photoPending}
          >
            {t('Donation_Common_ViewHistory')}
          </button>
        </div>
      </div>

      <FooterBanner />

      {/* QR 크게 보기 팝업 — 흰 카드에 QR 만(문구 없음), 닫기는 카드 오른쪽 위 바깥 */}
      {qrOpen && (
        <div className="sc2-qr-dim" role="presentation" onClick={() => setQrOpen(false)}>
          <div className="sc2-qr-panel" onClick={(e) => e.stopPropagation()}>
            <div className="sc2-qr-modal">
              <QRCodeSVG
                value={qrValue}
                size={620}
                bgColor="#FFFFFF"
                fgColor="#000000"
                level="M"
                marginSize={0}
              />
            </div>
            <button
              type="button"
              className="sc2-qr-modal__close"
              style={{ backgroundColor: theme.primary }}
              aria-label={t('Donation_Common_Close')}
              onClick={() => setQrOpen(false)}
            >
              ✕
            </button>
          </div>
        </div>
      )}
    </PageBody>
  );
}
