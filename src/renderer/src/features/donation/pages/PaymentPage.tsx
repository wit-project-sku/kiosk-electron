import { useCallback, useEffect, useRef, useState } from 'react';
import { useAppNavigate } from '../hooks/useAppNavigate';
import {
  buildPaymentRequest,
  cancelPendingPayment,
  createMerchantUid,
  processPayment,
} from '../api/payments';
import { PaymentStatusOverlay } from '../components/PaymentStatusOverlay';
import { AppHeader } from '../components/AppHeader';
import { FooterBanner } from '../components/FooterBanner';
import { PageBody } from '../components/layout/PageBody';
import { useDonationStore } from '../store/donationStore';
import { useTheme } from '../theme/ThemeContext';
import { formatCampaignProgressAmounts } from '../utils/campaignProgress';
import type { PaymentMethod } from '../types';
import './PaymentPage.css';
import { paymentErrorText, splitAroundLogo, useDonationText } from '../i18n/useDonationText';
import { formatCurrency } from '../utils/format';
import heartIcon from '../assets/icon-heart.png';
import cardIcon from '../assets/icon-card.png';

export function PaymentPage() {
  const { t, pick, won, org, lang } = useDonationText();
  const navigate = useAppNavigate();
  const { theme, organizer } = useTheme();
  const { selectedCampaign, amount, setPaymentMethod, setMerchantUid } = useDonationStore();

  const [overlay, setOverlay] = useState<'card' | null>(null);
  const [cardSelected, setCardSelected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const merchantUidRef = useRef<string | null>(null);

  useEffect(() => {
    if (!selectedCampaign || amount <= 0) {
      navigate('/amount', { replace: true });
    }
  }, [selectedCampaign, amount, navigate]);

  const runPayment = useCallback(
    async (method: PaymentMethod) => {
      if (!selectedCampaign || !method) {
        throw new Error('Missing campaign or payment method');
      }
      if (!merchantUidRef.current) {
        merchantUidRef.current = createMerchantUid();
        setMerchantUid(merchantUidRef.current);
      }
      await processPayment(
        buildPaymentRequest(merchantUidRef.current, selectedCampaign.id, amount, method, 'NGO'),
      );
    },
    [selectedCampaign, amount, setMerchantUid],
  );

  const selectCard = () => {
    setError(null);
    setCardSelected(true);
    setPaymentMethod('card');
  };

  const startPayment = () => {
    if (!cardSelected) return;
    setError(null);
    merchantUidRef.current = createMerchantUid();
    setMerchantUid(merchantUidRef.current);
    setOverlay('card');
  };

  const handlePaymentError = (err: unknown) => {
    merchantUidRef.current = null;
    setMerchantUid(null);
    setError(paymentErrorText(err, lang));
  };

  const finishPayment = () => {
    setOverlay(null);
    navigate('/certificate-prompt');
  };

  const cancelPayment = () => {
    // 팝업은 즉시 닫고(네트워크 대기 없이), 취소 요청은 백그라운드로 보낸다.
    const merchantUid = merchantUidRef.current;
    merchantUidRef.current = null;
    setMerchantUid(null);
    setOverlay(null);
    if (merchantUid) {
      void cancelPendingPayment({ merchantUid }).catch(() => {
        /* 백그라운드 취소 — 실패해도 이미 닫힌 팝업엔 영향 없음 */
      });
    }
  };

  if (!selectedCampaign) return null;

  const progress = formatCampaignProgressAmounts(selectedCampaign);
  const orgName = org(organizer, selectedCampaign);
  const [partnerBefore, partnerAfter] = splitAroundLogo(t('Donation_Common_PartnerLine'));

  return (
    <PageBody className="payment-page">
      <AppHeader subtitle={t('Donation_Payment_Subtitle')} />

      <div className="payment-page__body">
        <button
          type="button"
          className="pay-chip"
          onClick={() => navigate('/amount')}
          style={{ backgroundColor: theme.primary }}
        >
          <img src={heartIcon} alt="" className="pay-chip__heart" />
          <span>{pick(selectedCampaign.titleI18n, selectedCampaign.title)}</span>
        </button>

        {/* 기부 금액 박스 — Figma 5535:18087: 회색 테두리(#e8e8e8), 강조색 아님 */}
        <div className="pay-amount-card">
          <p className="pay-amount-card__label">{t('Donation_Common_DonationAmount')}</p>
          <p className="pay-amount-card__value">{won(amount)}</p>
        </div>

        <h2 className="pay-method-title">{t('Donation_Common_Card')}</h2>

        <button
          type="button"
          className={`pay-card${cardSelected ? ' pay-card--on' : ''}`}
          onClick={selectCard}
          aria-pressed={cardSelected}
          style={cardSelected ? { borderColor: theme.primary } : undefined}
        >
          <img className="pay-card__icon" src={cardIcon} alt="" />
          <span
            className="pay-card__label"
            style={cardSelected ? { color: theme.primary } : undefined}
          >
            {t('Donation_Common_CreditDebitCard')}
          </span>
        </button>

        {error && (
          <p className="pay-error" role="alert">
            {error}
          </p>
        )}

        <button
          type="button"
          className="pay-cta"
          onClick={startPayment}
          disabled={!cardSelected}
          style={cardSelected ? { backgroundColor: theme.primary } : undefined}
        >
          {t('Donation_Common_Pay')}
        </button>

        <p className="pay-partner">
          <span>{partnerBefore}</span>
          <img src={organizer.logo} alt={orgName} className="pay-partner__logo" />
          <span>{partnerAfter}</span>
        </p>

        <div className="pay-funding">
          <p className="pay-funding__label" style={{ color: theme.primary }}>
            {t('Donation_Common_FundingStatus')}
          </p>
          <div className="pay-funding__bar">
            <div
              className="pay-funding__fill"
              style={{
                width: `${progress.percent}%`,
                backgroundColor: theme.primary,
              }}
            />
          </div>
          <p className="pay-funding__amount" style={{ color: theme.primary }}>
            {formatCurrency(progress.accumulated)} / {won(progress.target)}
          </p>
        </div>
      </div>

      <FooterBanner />

      {overlay === 'card' && (
        <PaymentStatusOverlay
          amount={amount}
          onProcessPayment={() => runPayment('card')}
          onComplete={finishPayment}
          onCancel={cancelPayment}
          onPaymentFailed={handlePaymentError}
        />
      )}
    </PageBody>
  );
}
