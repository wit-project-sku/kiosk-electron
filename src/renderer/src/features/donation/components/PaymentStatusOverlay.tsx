import { useCallback, useEffect, useRef, useState } from 'react';
import { useTheme } from '../theme/ThemeContext';
import { classifyCardError, type CardErrorKind } from '../utils/donationErrors';
import cardReader from '../assets/card-reader-illust.png';
import errComm from '../assets/error-comm.png';
import errTimeout from '../assets/error-timeout.png';
import errInsufficient from '../assets/error-insufficient.png';
import './PaymentStatusOverlay.css';
import { useDonationText } from '../i18n/useDonationText';

type ErrorKind = CardErrorKind;
/** 결제 성공 시엔 팝업에서 완료 화면을 띄우지 않고 바로 다음 페이지로 넘어간다
 *  (완료 화면은 /school-complete · /certificate-prompt 가 담당) → "success" 단계 없음. */
type Step = 'insert' | 'processing' | 'error';

interface PaymentStatusOverlayProps {
  amount: number;
  inline?: boolean;
  onProcessPayment: () => Promise<void>;
  onComplete: () => void;
  onCancel: () => void | Promise<void>;
  onPaymentFailed: (error: unknown) => void;
}

/** Title/desc are Donation_* keys. */
const ERROR_META: Record<ErrorKind, { title: string; desc: string; img: string }> = {
  comm: {
    title: 'Donation_Overlay_CommTitle',
    desc: 'Donation_Overlay_CommDesc',
    img: errComm,
  },
  timeout: {
    title: 'Donation_Overlay_TimeoutTitle',
    desc: 'Donation_Overlay_TimeoutDesc',
    img: errTimeout,
  },
  insufficient: {
    title: 'Donation_Overlay_InsufficientTitle',
    desc: 'Donation_Overlay_InsufficientDesc',
    img: errInsufficient,
  },
};

/**
 * Card payment overlay — visual states from the Figma mockups
 * (insert → processing → success, plus comm/timeout/insufficient errors) with a
 * 30s timer badge. The payment API
 * calls live in PaymentPage; this only drives the presentation.
 */
export function PaymentStatusOverlay({
  amount,
  inline = false,
  onProcessPayment,
  onComplete,
  onCancel,
  onPaymentFailed,
}: PaymentStatusOverlayProps) {
  const { t, won } = useDonationText();
  const { theme } = useTheme();
  const [step, setStep] = useState<Step>('insert');
  const [errorKind, setErrorKind] = useState<ErrorKind>('comm');
  const [timer, setTimer] = useState(30);
  const cancelledRef = useRef(false);
  const refs = useRef({ onProcessPayment, onComplete, onCancel, onPaymentFailed });
  refs.current = { onProcessPayment, onComplete, onCancel, onPaymentFailed };

  const run = useCallback(() => {
    cancelledRef.current = false;
    setStep('insert');
    setTimer(30);
    const toProcessing = window.setTimeout(() => {
      if (!cancelledRef.current)
        setStep((current) => (current === 'insert' ? 'processing' : current));
    }, 1200);

    void (async () => {
      try {
        await refs.current.onProcessPayment();
        if (cancelledRef.current) return;
        window.clearTimeout(toProcessing);
        // 결제 성공 — 팝업에 완료 화면을 띄우지 않고 곧바로 다음 페이지로 넘긴다.
        refs.current.onComplete();
      } catch (err) {
        if (cancelledRef.current) return;
        window.clearTimeout(toProcessing);
        setErrorKind(classifyCardError(err));
        setStep('error');
        refs.current.onPaymentFailed(err);
      }
    })();
  }, []);

  useEffect(() => {
    run();
    return () => {
      cancelledRef.current = true;
    };
  }, [run]);

  // 30s timer while waiting for the reader
  useEffect(() => {
    if (step !== 'insert' && step !== 'processing') return;
    const id = window.setInterval(() => setTimer((t) => (t <= 1 ? 0 : t - 1)), 1000);
    return () => window.clearInterval(id);
  }, [step]);

  const handleCancel = () => {
    cancelledRef.current = true;
    refs.current.onCancel();
  };

  const isError = step === 'error';
  const waiting = step === 'insert' || step === 'processing';

  const amountCard = (
    <div className="pso__amount-card">
      <p className="pso__amount-label">{t('Donation_Common_DonationAmount')}</p>
      <p className="pso__amount-value">{won(amount)}</p>
    </div>
  );

  const handleBackdrop = (event: React.MouseEvent<HTMLDivElement>) => {
    // 카드(모달) 바깥(백드롭)을 눌렀을 때만 닫기
    if (event.target === event.currentTarget) handleCancel();
  };

  return (
    <div
      className={`pso${inline ? ' pso--inline' : ''}`}
      role="dialog"
      aria-modal={!inline}
      onClick={handleBackdrop}
    >
      <div className={`pso__card${isError ? ' pso__card--error' : ''}`}>
        {!isError && (
          <span className="pso__timer" style={{ backgroundColor: theme.primary }}>
            {t('Donation_Overlay_Seconds', { n: timer })}
          </span>
        )}

        {waiting && (
          <>
            <h2 className="pso__title">
              {t(
                step === 'insert'
                  ? 'Donation_Overlay_InsertTitle'
                  : 'Donation_Overlay_ProcessingTitle',
              )}
            </h2>
            <p className="pso__desc">
              {t(
                step === 'insert'
                  ? 'Donation_Overlay_InsertDesc'
                  : 'Donation_Overlay_ProcessingDesc',
              )}
            </p>
            {amountCard}
            <img className="pso__reader" src={cardReader} alt="" />
            <div className="pso__bar">
              <div className="pso__bar-fill" style={{ backgroundColor: theme.primary }} />
            </div>
            <button type="button" className="pso__cancel" onClick={handleCancel}>
              {t('Donation_Common_Cancel')}
            </button>
          </>
        )}

        {isError && (
          <>
            <h2 className="pso__title pso__title--error">{t(ERROR_META[errorKind].title)}</h2>
            <p className="pso__desc">{t(ERROR_META[errorKind].desc)}</p>
            {amountCard}
            <img className="pso__error-icon" src={ERROR_META[errorKind].img} alt="" />
            <button type="button" className="pso__retry" onClick={run}>
              {t('Donation_Common_Retry')}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
