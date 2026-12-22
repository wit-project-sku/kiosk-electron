import { useEffect } from 'react';
import { useAppNavigate } from '../hooks/useAppNavigate';
import { AppHeader } from '../components/AppHeader';
import { FooterBanner } from '../components/FooterBanner';
import { PageBody } from '../components/layout/PageBody';
import { useDonationStore } from '../store/donationStore';
import { useTheme } from '../theme/ThemeContext';
import { finishDonationFlow } from '../config/navigation';
import { formatCampaignProgressAmounts } from '../utils/campaignProgress';
import './CertificatePromptPage.css';
import { splitAroundLogo, useDonationText } from '../i18n/useDonationText';
import { formatCurrency } from '../utils/format';
import heartIcon from '../assets/icon-heart.png';

/**
 * 결제 완료 후 기부증서 발급 여부를 묻는 화면 (Figma 5558:18712).
 * "기부증서 발급" → 이름/전화 입력(/message), "아니요. 괜찮아요." → 세션 종료(홈).
 */
export function CertificatePromptPage() {
  const { t, pick, won, org } = useDonationText();
  const navigate = useAppNavigate();
  const { theme, organizer } = useTheme();
  const { selectedCampaign, amount, resetSession } = useDonationStore();

  useEffect(() => {
    if (!selectedCampaign || amount <= 0) {
      navigate('/amount', { replace: true });
    }
  }, [selectedCampaign, amount, navigate]);

  if (!selectedCampaign) return null;

  const progress = formatCampaignProgressAmounts(selectedCampaign);
  const orgName = org(organizer, selectedCampaign);
  const [partnerBefore, partnerAfter] = splitAroundLogo(t('Donation_Common_PartnerLine'));

  return (
    <PageBody className="cert-prompt">
      <AppHeader
        showBack
        subtitle={t('Donation_Common_HeartDelivered')}
        onBack={() => finishDonationFlow(navigate, resetSession)}
      />

      <div className="cert-prompt__body">
        <div className="cert-prompt__chip" style={{ backgroundColor: theme.primary }}>
          <img src={heartIcon} alt="" className="cert-prompt__heart" />
          <span>{pick(selectedCampaign.titleI18n, selectedCampaign.title)}</span>
        </div>

        <div className="cert-prompt__complete">
          {/* 완료 체크 — 조직 테마색 원 + 흰 체크 */}
          <svg
            className="cert-prompt__check"
            viewBox="0 0 301 301"
            fill="none"
            aria-hidden
            xmlns="http://www.w3.org/2000/svg"
          >
            <circle cx="150.5" cy="150.5" r="150.5" fill={theme.primary} />
            <path
              d="M88 154L131 197L214 106"
              stroke="#ffffff"
              strokeWidth="24"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <h2 className="cert-prompt__complete-title">{t('Donation_Common_PaymentComplete')}</h2>
          <p className="cert-prompt__complete-desc">{t('Donation_Common_HeartDelivered')}</p>
          <div className="cert-prompt__amount-card">
            <p className="cert-prompt__amount-label">{t('Donation_Common_DonationAmount')}</p>
            <div className="cert-prompt__amount-spacer" aria-hidden />
            <p className="cert-prompt__amount-value">{won(amount)}</p>
          </div>
        </div>

        <div className="cert-prompt__actions">
          <button
            type="button"
            className="cert-prompt__decline"
            onClick={() => finishDonationFlow(navigate, resetSession)}
          >
            {t('Donation_CertPrompt_Decline')}
          </button>
          <button
            type="button"
            className="cert-prompt__issue"
            style={{ backgroundColor: theme.primary }}
            onClick={() => navigate('/message')}
          >
            {t('Donation_CertPrompt_Issue')}
          </button>
        </div>

        <p className="cert-prompt__partner">
          <span>{partnerBefore}</span>
          <img src={organizer.logo} alt={orgName} className="cert-prompt__partner-logo" />
          <span>{partnerAfter}</span>
        </p>

        <div className="cert-prompt__funding">
          <p className="cert-prompt__funding-label" style={{ color: theme.primary }}>
            {t('Donation_Common_FundingStatus')}
          </p>
          <div className="cert-prompt__funding-bar">
            <div
              className="cert-prompt__funding-fill"
              style={{
                width: `${progress.percent}%`,
                backgroundColor: theme.primary,
              }}
            />
          </div>
          <p className="cert-prompt__funding-amount" style={{ color: theme.primary }}>
            {formatCurrency(progress.accumulated)} / {won(progress.target)}
          </p>
        </div>
      </div>

      <FooterBanner />
    </PageBody>
  );
}
