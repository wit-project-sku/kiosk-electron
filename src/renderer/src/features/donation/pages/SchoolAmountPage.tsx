import { useEffect, useState } from 'react';
import { useAppNavigate } from '../hooks/useAppNavigate';
import { PageBody } from '../components/layout/PageBody';
import { AppHeader } from '../components/AppHeader';
import { FooterBanner } from '../components/FooterBanner';
import { IconHeart } from '../components/Icon';
import { useDonationStore } from '../store/donationStore';
import { useTheme } from '../theme/ThemeContext';
import { getCampaignProgressPercent } from '../utils/campaignProgress';
import './SchoolAmountPage.css';
import { useDonationText } from '../i18n/useDonationText';
import { formatCurrency } from '../utils/format';

/** Figma 5591:41169~41172 기부금 프리셋 */
const PRESETS = [1000, 2000, 10000, 20000];

/**
 * 학교 기부금 선택 화면 (Figma 5535:18164 · 5591:41182).
 * 촬영 후(AI 생성 대기 중) 진입 — 학교 배지 + 기부금 프리셋 4종 + 기부하기 버튼
 * + 캠페인/모금 현황. 프리셋 선택 시 카드 테두리·기부하기 버튼이 테마 초록으로 활성화된다.
 */
export function SchoolAmountPage() {
  const { t, pick, won } = useDonationText();
  const navigate = useAppNavigate();
  const { theme } = useTheme();
  const { selectedCampaign, setAmount } = useDonationStore();
  const [selected, setSelected] = useState<number | null>(null);

  useEffect(() => {
    if (!selectedCampaign) navigate('/', { replace: true });
  }, [selectedCampaign, navigate]);

  if (!selectedCampaign) return null;

  const donate = () => {
    if (selected == null) return;
    setAmount(selected);
    navigate('/school-payment');
  };

  return (
    <PageBody className="school-amount" scroll={false}>
      <AppHeader subtitle={t('Donation_Common_SelectAmount')} backTo="/outfit" />

      <div className="sa-body">
        {/* 학교 배지 — Figma 5535:18168 초록 pill + 하트 + 학교명 */}
        <div className="sa-badge" style={{ backgroundColor: theme.primary }}>
          <IconHeart size={68} aria-hidden />
          <span className="sa-badge__name">
            {pick(selectedCampaign.titleI18n, selectedCampaign.title)}
          </span>
        </div>

        {/* Figma 5591:41164 */}
        <p className="sa-label">{t('Donation_Common_SelectAmount')}</p>

        {/* 기부금 프리셋 — Figma 5591:41165~41172 (2×2) */}
        <div className="sa-amounts">
          {PRESETS.map((amount) => {
            const isSelected = selected === amount;
            return (
              <button
                key={amount}
                type="button"
                className={`sa-amount${isSelected ? ' is-selected' : ''}`}
                style={isSelected ? { borderColor: theme.primary } : undefined}
                onClick={() => setSelected(amount)}
              >
                +{won(amount)}
              </button>
            );
          })}
        </div>

        {/* 기부하기 — 미선택 회색 / 선택 시 테마 초록 (Figma 5591:41162 → 41184) */}
        <button
          type="button"
          className="sa-donate"
          style={selected != null ? { backgroundColor: theme.primary } : undefined}
          onClick={donate}
          disabled={selected == null}
        >
          {t('Donation_Common_Donate')}
        </button>

        {/* 모금 현황 — Figma 5591:41174~41180 */}
        <div className="sa-funding">
          <p className="sa-funding__label" style={{ color: theme.primary }}>
            {t('Donation_Common_FundingStatus')}
          </p>
          <div className="sa-funding__bar">
            <div
              className="sa-funding__fill"
              style={{
                width: `${getCampaignProgressPercent(selectedCampaign.accumulatedAmount, selectedCampaign.targetAmount)}%`,
                backgroundColor: theme.primary,
              }}
            />
          </div>
          <p className="sa-funding__amount" style={{ color: theme.primary }}>
            {formatCurrency(selectedCampaign.accumulatedAmount)} /{' '}
            {won(selectedCampaign.targetAmount)}
          </p>
        </div>

        {/* 참여자·수혜자 — 모금 현황 카드 바로 아래 (Regular 70 #636363, 중앙) */}
        <p className="sa-stats">
          {t('Donation_Common_Stats', {
            participants: selectedCampaign.participantCount ?? 0,
            beneficiaries: selectedCampaign.studentCount ?? 0,
          })}
        </p>
      </div>

      <FooterBanner />
    </PageBody>
  );
}
