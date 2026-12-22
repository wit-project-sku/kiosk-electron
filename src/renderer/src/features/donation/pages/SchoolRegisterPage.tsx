import { useMemo, useState } from 'react';
import { useAppNavigate } from '../hooks/useAppNavigate';
import { PageBody } from '../components/layout/PageBody';
import { AppHeader } from '../components/AppHeader';
import { FooterBanner } from '../components/FooterBanner';
import { VirtualKeyboard } from '../components/VirtualKeyboard';
import { IconCheck } from '../components/Icon';
import { useDonationStore } from '../store/donationStore';
import { useTheme } from '../theme/ThemeContext';
import { appendKeyboardInput, removeLastHangul } from '../utils/hangulInput';
import './SchoolRegisterPage.css';
import { useDonationText } from '../i18n/useDonationText';

const MAX_NAME_LENGTH = 20;
/** 졸업연도 드롭다운 시작 연도 (1980 ~ 현재) */
const START_YEAR = 1980;

/** 개인정보 처리방침 본문 — Figma 5827:170942 (문구 그대로). */
/** Donation_Privacy_S{n}_Line1..count keys. */
function privacyLines(section: number, count: number): string[] {
  return Array.from({ length: count }, (_, i) => `Donation_Privacy_S${section}_Line${i + 1}`);
}

const PRIVACY_SECTIONS: { heading: string; lines: string[] }[] = [
  { heading: 'Donation_Privacy_S1_Heading', lines: privacyLines(1, 3) },
  { heading: 'Donation_Privacy_S2_Heading', lines: privacyLines(2, 3) },
  { heading: 'Donation_Privacy_S3_Heading', lines: privacyLines(3, 1) },
  { heading: 'Donation_Privacy_S4_Heading', lines: privacyLines(4, 4) },
  { heading: 'Donation_Privacy_S5_Heading', lines: privacyLines(5, 4) },
  { heading: 'Donation_Privacy_S6_Heading', lines: privacyLines(6, 1) },
  { heading: 'Donation_Privacy_S7_Heading', lines: privacyLines(7, 2) },
];

/**
 * 학교 기부한컷 등록 화면 (Figma 5659:87121 열림 / 5597:41982 입력).
 * 졸업연도(1980~현재) + 이름/닉네임 + 동의 후 등록하기.
 */
export function SchoolRegisterPage() {
  const { t } = useDonationText();
  const navigate = useAppNavigate();
  const { theme } = useTheme();
  const { selectedCampaign, donorName, setDonorName, graduationYear, setGraduationYear } =
    useDonationStore();

  // 1980 ~ 현재 연도 (최신순: 현재 연도가 맨 위)
  const years = useMemo(() => {
    const current = new Date().getFullYear();
    const count = current - START_YEAR + 1;
    return Array.from({ length: count }, (_, i) => current - i);
  }, []);

  const selectedYear = graduationYear ?? years[0];
  const [yearOpen, setYearOpen] = useState(false);
  const [consent, setConsent] = useState(false);
  const [policyOpen, setPolicyOpen] = useState(false);

  const canSubmit = donorName.trim().length > 0 && consent;

  const handleKeyPress = (key: string) => {
    if (key === '\n') return;
    const next = appendKeyboardInput(donorName, key);
    if (next.length > MAX_NAME_LENGTH) return;
    setDonorName(next);
  };

  const register = () => {
    if (!canSubmit) return;
    setGraduationYear(selectedYear ?? null);
    navigate('/school-certificate');
  };

  if (!selectedCampaign) {
    navigate('/', { replace: true });
    return null;
  }

  return (
    <PageBody className="school-register" scroll={false}>
      {/* Figma I5597:41985;1233:2178 — 서브타이틀 문구 + brown02(#8b7355) */}
      <AppHeader backTo="/school-complete" subtitle={t('Donation_Common_HeartDelivered')} />

      <div className="sr-body">
        {/* 기부한컷 받기 카드 — Figma 5659:87140 초록 테두리 15px */}
        <div className="sr-card" style={{ borderColor: theme.primary }}>
          <h2 className="sr-card__title" style={{ color: theme.primary }}>
            {t('Donation_SchoolRegister_CardTitle')}
          </h2>

          <div className="sr-fields">
            {/* 졸업연도 드롭다운 */}
            <div className="sr-field sr-field--year">
              <span className="sr-field__label">{t('Donation_SchoolRegister_GradYear')}</span>
              <button
                type="button"
                className="sr-select"
                onClick={() => setYearOpen((v) => !v)}
                aria-haspopup="listbox"
                aria-expanded={yearOpen}
              >
                <span className="sr-select__value">{selectedYear}</span>
                <span className="sr-select__arrow" style={{ color: theme.primary }} aria-hidden>
                  ▼
                </span>
              </button>

              {yearOpen && (
                <ul className="sr-options" role="listbox">
                  {years.map((year) => (
                    <li key={year} role="option" aria-selected={year === selectedYear}>
                      <button
                        type="button"
                        className={`sr-option${year === selectedYear ? ' is-selected' : ''}`}
                        style={year === selectedYear ? { color: theme.primary } : undefined}
                        onClick={() => {
                          setGraduationYear(year);
                          setYearOpen(false);
                        }}
                      >
                        {year}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* 이름/닉네임 */}
            <div className="sr-field sr-field--name">
              <span className="sr-field__label">{t('Donation_Common_NameLabel')}</span>
              <div className="sr-input">
                <span className="sr-input__value">{donorName}</span>
              </div>
            </div>
          </div>
        </div>

        {/* 동의 — [개인보호정책] 은 별도 버튼(중첩 버튼 금지)이며 누르면 처리방침 팝업 */}
        <div className="sr-consent">
          <button
            type="button"
            className="sr-consent__toggle"
            onClick={() => setConsent((v) => !v)}
            aria-pressed={consent}
            aria-label={t('Donation_SchoolRegister_ConsentAria')}
          >
            <span
              className={`sr-check${consent ? ' is-on' : ''}`}
              style={consent ? { backgroundColor: theme.primary } : undefined}
            >
              <IconCheck size={48} strokeWidth={3} aria-hidden />
            </span>
          </button>
          <p className="sr-consent__text">
            <button type="button" className="sr-policy-link" onClick={() => setPolicyOpen(true)}>
              {t('Donation_SchoolRegister_PolicyLink')}
            </button>{' '}
            {t('Donation_SchoolRegister_ConsentText')}
          </p>
        </div>

        {/* 등록하기 — 미완성 회색 / 완성 시 테마 초록 */}
        <button
          type="button"
          className="sr-submit"
          style={canSubmit ? { backgroundColor: theme.primary } : undefined}
          onClick={register}
          disabled={!canSubmit}
        >
          {t('Donation_SchoolRegister_Submit')}
        </button>
      </div>

      <div className="sr-keyboard">
        <VirtualKeyboard
          onKeyPress={handleKeyPress}
          onBackspace={() => setDonorName(removeLastHangul(donorName))}
          onSpace={() => donorName.length < MAX_NAME_LENGTH && setDonorName(`${donorName} `)}
        />
      </div>

      <FooterBanner />

      {/* 개인정보 처리방침 — Figma 5827:170940 (1820×2574, radius 53.625) */}
      {policyOpen && (
        <div className="sr-policy-dim" role="presentation" onClick={() => setPolicyOpen(false)}>
          <div className="sr-policy" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="sr-policy__close"
              aria-label={t('Donation_Common_Close')}
              onClick={() => setPolicyOpen(false)}
            >
              ✕
            </button>
            <div className="sr-policy__body">
              <h2 className="sr-policy__title">{t('Donation_Privacy_Title')}</h2>
              {PRIVACY_SECTIONS.map((section) => (
                <section key={section.heading} className="sr-policy__section">
                  <h3 className="sr-policy__heading">{t(section.heading)}</h3>
                  {section.lines.map((line) => (
                    <p key={line} className="sr-policy__line">
                      {t(line)}
                    </p>
                  ))}
                </section>
              ))}
            </div>
          </div>
        </div>
      )}
    </PageBody>
  );
}
