import { useCallback, useEffect, useMemo, useState } from 'react';
import { PageBody } from '../components/layout/PageBody';
import { AppHeader } from '../components/AppHeader';
import { FooterBanner } from '../components/FooterBanner';
import { useAppNavigate } from '../hooks/useAppNavigate';
import { useDonationStore } from '../store/donationStore';
import { useTheme } from '../theme/ThemeContext';
import { formatCampaignProgressAmounts } from '../utils/campaignProgress';
import './AmountPage.css';
import { splitAroundLogo, useDonationText } from '../i18n/useDonationText';
import { formatCurrency } from '../utils/format';
import heartIcon from '../assets/icon-heart.png';

export function AmountPage() {
  const { t, pick, won, org } = useDonationText();
  const navigate = useAppNavigate();
  const { selectedCampaign, setAmount } = useDonationStore();
  const { theme, organizer } = useTheme();

  const amountOptions = useMemo(
    () => selectedCampaign?.amountOptions ?? [],
    [selectedCampaign?.amountOptions],
  );
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  useEffect(() => {
    if (!selectedCampaign) navigate('/campaign', { replace: true });
  }, [selectedCampaign, navigate]);

  const progress = useMemo(
    () => (selectedCampaign ? formatCampaignProgressAmounts(selectedCampaign) : null),
    [selectedCampaign],
  );

  const handleDonate = useCallback(() => {
    if (selectedIndex == null) return;
    const option = amountOptions[selectedIndex];
    if (!option || option.amount <= 0) return;
    setAmount(option.amount);
    navigate('/payment');
  }, [selectedIndex, amountOptions, setAmount, navigate]);

  if (!selectedCampaign || !progress) return null;

  const hasSelection = selectedIndex != null;
  const orgName = org(organizer, selectedCampaign);
  const [partnerBefore, partnerAfter] = splitAroundLogo(t('Donation_Common_PartnerLine'));

  return (
    <PageBody className="amount-page">
      <AppHeader subtitle={t('Donation_Common_SelectAmount')} />

      <div className="amount-page__body">
        <button
          type="button"
          className="amount-chip"
          onClick={() => navigate('/campaign')}
          style={{ backgroundColor: theme.primary }}
        >
          <img src={heartIcon} alt="" className="amount-chip__heart" />
          <span>{pick(selectedCampaign.titleI18n, selectedCampaign.title)}</span>
        </button>

        {amountOptions.length === 0 ? (
          <p className="amount-empty">{t('Donation_Amount_Empty')}</p>
        ) : (
          <div className="amount-grid">
            {amountOptions.slice(0, 4).map((option, index) => {
              const active = selectedIndex === index;
              return (
                <button
                  key={`${option.amount}-${index}`}
                  type="button"
                  className={`amount-opt${active ? ' amount-opt--active' : ''}`}
                  onClick={() => setSelectedIndex(index)}
                  aria-pressed={active}
                  style={active ? { borderColor: theme.primary, color: theme.primary } : undefined}
                >
                  +{won(option.amount)}
                </button>
              );
            })}
          </div>
        )}

        <button
          type="button"
          className="amount-cta"
          onClick={handleDonate}
          disabled={!hasSelection}
          style={hasSelection ? { backgroundColor: theme.primary } : undefined}
        >
          {t('Donation_Common_Donate')}
        </button>

        <p className="amount-partner">
          <span>{partnerBefore}</span>
          <img src={organizer.logo} alt={orgName} className="amount-partner__logo" />
          <span>{partnerAfter}</span>
        </p>

        <div className="amount-funding">
          <p className="amount-funding__label" style={{ color: theme.primary }}>
            {t('Donation_Common_FundingStatus')}
          </p>
          <div className="amount-funding__bar">
            <div
              className="amount-funding__fill"
              style={{
                width: `${progress.percent}%`,
                backgroundColor: theme.primary,
              }}
            />
          </div>
          <p className="amount-funding__amount" style={{ color: theme.primary }}>
            {formatCurrency(progress.accumulated)} / {won(progress.target)}
          </p>
        </div>
      </div>

      <FooterBanner />
    </PageBody>
  );
}
