/**
 * 환율 of every site that has it. Drawn from 제주공항 (W008) — Figma 제주>환율-나라선택01, the 2026-08-24 redraw:
 * 6412:76217 (calculator), 6412:76438 (keyboard open), 6412:76521 / 6412:76726
 * (currency dropdown on the top / bottom field) and 6219:99645 (실시간 환율).
 * The 베리어프리 (♿) half follows the newer 2026-08-27 frames — 6326:84606,
 * 6460:117343, 6460:117395, 6460:118038 and 6460:117849.
 *
 * One screen, two tabs — 실시간 환율 on the left and open by default, 환율계산기
 * on the right:
 *   실시간 환율  a read-only rate list — white pill, 60px label/rate. The
 *                2026-09-09 redraw of 6219:99645 tightened the row to 210 on a
 *                250 pitch with a 150 flag and hung a "…기준" stamp above it;
 *                the ♿ frame 6326:84606 kept the 230/170/270 row, so the two
 *                layouts no longer share the pill's size. See the CSS.
 *   환율계산기   amount + currency → converted amount, with a numeric keypad and
 *                a currency dropdown per field
 *
 * The keypad and the two dropdowns are mutually exclusive overlays — opening one
 * closes the others, and a tap anywhere else closes all of them.
 *
 * ── Rate maths ────────────────────────────────────────────────────────
 * `ExchangeRate.rate` is 매매기준율 in KRW per `unitSize` units, and the unit is
 * baked into the Eximbank code: `JPY(100)` and `IDR(100)` are quoted per 100,
 * everything else per 1. KRW is NOT in the feed at all, so it is synthesized
 * with rate 1. Getting this wrong is a silent 100× error, so all conversion
 * goes through `krwPerUnit` and nothing else divides.
 */
import { useMemo, useState } from 'react';
import { jejuIconUrl } from '@renderer/assets/icons/jeju';
import { useExchangeStore } from '@renderer/store/exchangeStore';
import { pick, useLang } from '@renderer/lib/i18n';
import { sheetText, tExact } from '@renderer/lib/loc';
import type { Lang } from '@renderer/lib/i18n';
import korFlag from '@renderer/assets/photos/insadong/exchange/kor.png';
import jpnFlag from '@renderer/assets/photos/insadong/exchange/jpn.svg';
import usaFlag from '@renderer/assets/photos/insadong/exchange/usa.svg';
import eurFlag from '@renderer/assets/photos/insadong/exchange/eur.svg';
import chyFlag from '@renderer/assets/photos/insadong/exchange/chy.svg';
import gbpFlag from '@renderer/assets/photos/insadong/exchange/gbp.svg';
import cadFlag from '@renderer/assets/photos/insadong/exchange/cad.svg';
import hkgFlag from '@renderer/assets/photos/insadong/exchange/hkg.svg';
import thbFlag from '@renderer/assets/photos/insadong/exchange/thb.svg';
import sarFlag from '@renderer/assets/photos/insadong/exchange/sar.svg';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import sharedStyles from './ExchangePanel.module.css';

export type ExchangeTab = 'calc' | 'live';

/** Which field's dropdown is open, if any. */
type Picker = 'from' | 'to' | null;

interface Currency {
  /** Eximbank `cur_unit` — the key into `ExchangeSnapshot.rates`. */
  unit: string;
  /** Code shown beside the flag in the calculator (Figma: "JPY", "KRW"). */
  ccy: string;
  /** Row label in the 실시간 환율 list (Figma: "JPN (100¥)"). */
  label: string;
  flag: string;
}

/**
 * The nine currencies the other layouts already list, plus KRW for the
 * calculator. Order matches those screens so a visitor sees the same list
 * everywhere. Codes are Eximbank's, NOT ISO — Chinese yuan is `CNH`.
 */
const CURRENCIES: Currency[] = [
  { unit: 'KRW', ccy: 'KRW', label: 'KOR (1₩)', flag: korFlag },
  { unit: 'JPY(100)', ccy: 'JPY', label: 'JPN (100¥)', flag: jpnFlag },
  { unit: 'USD', ccy: 'USD', label: 'USA (1$)', flag: usaFlag },
  { unit: 'EUR', ccy: 'EUR', label: 'EUR (1€)', flag: eurFlag },
  { unit: 'CNH', ccy: 'CNY', label: 'CHY (1¥)', flag: chyFlag },
  { unit: 'GBP', ccy: 'GBP', label: 'GBP (1£)', flag: gbpFlag },
  { unit: 'CAD', ccy: 'CAD', label: 'CAD (1$)', flag: cadFlag },
  { unit: 'HKD', ccy: 'HKD', label: 'HKD (1$)', flag: hkgFlag },
  { unit: 'THB', ccy: 'THB', label: 'THB (1฿)', flag: thbFlag },
  { unit: 'SAR', ccy: 'SAR', label: 'SAR (1﷼)', flag: sarFlag },
];

const byUnit = (unit: string): Currency =>
  CURRENCIES.find((c) => c.unit === unit) ?? (CURRENCIES[0] as Currency);

/**
 * Row order IS the drawn order — .tabs is a two-up flex row with no per-tab
 * positioning — and every page opens on the first entry. 실시간 환율 leads: it is the read-only view, so it is
 * what a visitor who only wants to glance at a rate needs, and the calculator
 * is one tap away for the visitor who wants to do something.
 */
const TABS: ReadonlyArray<{ id: ExchangeTab; label: Partial<Record<Lang, string>> }> = [
  {
    id: 'live',
    label: {
      ko: '실시간 환율',
      en: 'Live Rates',
      ja: 'リアルタイム為替',
      zh: '实时汇率',
      vi: 'Tỷ giá trực tiếp',
      th: 'อัตราเรียลไทม์',
      ru: 'Курсы валют',
      id: 'Kurs Terkini',
    },
  },
  {
    id: 'calc',
    label: {
      // Written closed-up in the design (6412:76320), not "환율 계산기" — which
      // IS how the sheet spells it, and the sheet wins. Kept as the fallback.
      ko: '환율계산기',
      en: 'Converter',
      ja: '為替計算機',
      zh: '汇率计算器',
      vi: 'Máy tính tỷ giá',
      th: 'เครื่องคำนวณ',
      ru: 'Калькулятор',
      id: 'Kalkulator',
    },
  },
];

const AMOUNT_LABEL = {
  ko: '금액:',
  en: 'Amount:',
  ja: '金額:',
  zh: '金额:',
  vi: 'Số tiền:',
  th: 'จำนวนเงิน:',
  ru: 'Сумма:',
  id: 'Jumlah:',
};

const RESULT_LABEL = {
  ko: '환전:',
  en: 'Converted:',
  ja: '換算:',
  zh: '兑换:',
  vi: 'Quy đổi:',
  th: 'แลกเปลี่ยน:',
  ru: 'Обмен:',
  id: 'Konversi:',
};

/*
 * Placeholders for the two empty fields. The calculator used to open on a
 * seeded `1`, which reads as a real entry a visitor has to clear before they
 * can type — and the 기준 환율 pill above already states the 1-unit rate, so the
 * seed was showing the same number twice. Both fields now open empty and say
 * what they are instead.
 *
 * The pair is deliberately asymmetric: 금액 is tappable, so its hint is an
 * instruction, while 환전 is read-only (`.fieldResult` sets cursor:default), so
 * its hint explains that the number arrives by itself rather than inviting a
 * tap that does nothing.
 *
 * Authored here rather than pulled from Localization_Jeju: the sheet has no key
 * for either string (Exchange_desc_2/_desc_3 are lower-cased prose — see
 * `exchangeText`). Covers all 11 SupportedLanguage values, not just the 8 in
 * languageStore's ALLOWED, so enabling zh_cn / zh_tw / es needs nothing here;
 * `pick` falls back to ko for anything missing anyway.
 */
const AMOUNT_PLACEHOLDER = {
  ko: '금액을 입력하세요',
  en: 'Enter amount',
  ja: '金額を入力してください',
  zh: '请输入金额',
  zh_cn: '请输入金额',
  zh_tw: '請輸入金額',
  vi: 'Nhập số tiền',
  th: 'กรอกจำนวนเงิน',
  ru: 'Введите сумму',
  id: 'Masukkan jumlah',
  es: 'Ingrese el importe',
};

const RESULT_PLACEHOLDER = {
  ko: '자동으로 계산됩니다',
  en: 'Calculated automatically',
  ja: '自動で計算されます',
  zh: '自动计算',
  zh_cn: '自动计算',
  zh_tw: '自動計算',
  vi: 'Tự động tính',
  th: 'คำนวณอัตโนมัติ',
  ru: 'Рассчитается автоматически',
  id: 'Dihitung otomatis',
  es: 'Se calcula automáticamente',
};

/**
 * Localized sheet string with the authored table behind it — the same
 * `sheetText` contract JejuHome and JejuAbout use, so an operator edit reaches
 * the kiosk on the next night sync with no rebuild.
 *
 * Wired 2026-08-27: Localization_Jeju has carried `Exchange_tab_1` / `_tab_2` /
 * `_desc_1` in all eight languages for a while and this screen was reading none
 * of them. `Exchange_desc_2` (금액) and `_desc_3` (환전) are read only
 * with `sheetFieldLabels`: the design's labels end in a colon the sheet does not store, and the
 * sheet's English is lower-cased mid-sentence prose ("amount", "currency
 * exchange") rather than a field label.
 */
const exchangeText = (key: string, lang: Lang, fallback: Partial<Record<Lang, string>>): string =>
  sheetText(key, lang, fallback);

const BASE_LABEL = {
  ko: '기준 환율',
  en: 'Base rate',
  ja: '基準為替レート',
  zh: '基准汇率',
  vi: 'Tỷ giá cơ sở',
  th: 'อัตราอ้างอิง',
  ru: 'Базовый курс',
  id: 'Kurs dasar',
};

/** When the snapshot was fetched — `{t}` is the `26.08.30. 19:30` stamp. */
const AS_OF = {
  ko: '{t} 기준',
  en: 'As of {t}',
  ja: '{t} 基準',
  zh: '{t} 基准',
  vi: 'Tính đến {t}',
  th: 'ณ {t}',
  ru: 'на {t}',
  id: 'Per {t}',
};

/** The 원 suffix on the live list, matching HwaseongExchange. */
const WON = {
  ko: '원',
  en: ' KRW',
  ja: 'ウォン',
  zh: '韩元',
  vi: ' KRW',
  th: ' KRW',
  ru: ' KRW',
  id: ' KRW',
};

const NO_RATES = {
  ko: '환율 정보를 불러오지 못했습니다.\n잠시 후 다시 시도해주세요.',
  en: 'Exchange rates are unavailable.\nPlease try again shortly.',
  ja: '為替レートを取得できませんでした。\nしばらくしてからお試しください。',
  zh: '暂时无法获取汇率。\n请稍后再试。',
  vi: 'Không tải được tỷ giá.\nVui lòng thử lại sau.',
  th: 'ไม่สามารถโหลดอัตราแลกเปลี่ยนได้\nโปรดลองอีกครั้ง',
  ru: 'Курсы валют недоступны.\nПопробуйте позже.',
  id: 'Kurs tidak tersedia.\nSilakan coba lagi nanti.',
};

/** Eximbank bakes the quote size into the code: `JPY(100)` is per 100 yen. */
function unitSize(unit: string): number {
  return /\(100\)/.test(unit) ? 100 : 1;
}

/** The longest amount the keypad takes. */
const MAX_DIGITS = 9;

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

/** Group digits for display. Never called with `''` — an empty field draws
 *  AMOUNT_PLACEHOLDER instead — but the `|| '0'` keeps it total. */
function groupDigits(digits: string): string {
  const n = Number(digits || '0');
  return n.toLocaleString('en-US');
}

/** Trim to at most `decimals`, then group — 1,460,150 / 0.72 / 9.19. */
function formatAmount(value: number, decimals = 2): string {
  if (!Number.isFinite(value)) return '—';
  return value.toLocaleString('en-US', { maximumFractionDigits: decimals });
}

/**
 * `fetchedAt` → the design's `26.08.30. 19:30`. Hand-formatted rather than
 * `toLocaleString`: the frame draws a fixed two-digit-year shape, and the kiosk
 * renders eight languages that would each format it differently.
 */
function formatFetchedAt(iso: string | undefined): string | undefined {
  if (!iso) return undefined;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return undefined;
  const p = (n: number): string => String(n).padStart(2, '0');
  return `${p(d.getFullYear() % 100)}.${p(d.getMonth() + 1)}.${p(d.getDate())}. ${p(d.getHours())}:${p(d.getMinutes())}`;
}

interface ExchangePanelProps {
  tab: ExchangeTab;
  onTab: (tab: ExchangeTab) => void;
  /** Sheet row of each tab's label: 제주's sheet numbers the two the other way round. */
  tabKeys: Record<ExchangeTab, string>;
  /** A site's own stylesheet, under this component's class names (제주). */
  styles?: Readonly<Record<string, string>>;
  /** A site's own ⇅ picture; without it the disc is drawn in the main colour. */
  swapIcon?: string;
  /** The '… 기준' stamp is drawn inside the base-rate pill (제주), not under it. */
  stampInPill?: boolean;
  /** Take 금액 and 환전 from the sheet too, where its rows are written as labels (오색시장). */
  sheetFieldLabels?: boolean;
  /** The customer display has a clip per tab (인사동, 제주); elsewhere it keeps the page's own. */
  tabClips?: boolean;
}

/** The ⇅ disc (7553:50530), in the site's main colour. */
function SwapIcon({ className }: { className: string | undefined }): JSX.Element {
  return (
    <svg viewBox="0 0 162 162" className={className} fill="none" aria-hidden="true">
      <circle cx="81" cy="81" r="81" fill="var(--kiosk-primary)" />
      <path
        d="M53 42V121M30.7 98.7L53 121L75.3 98.7M108.5 120.8V42M86.2 64.3L108.5 42L130.8 64.3"
        stroke="#fff"
        strokeWidth="7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * 환율 inside the site's own page: 실시간 환율 rows, and the calculator with
 * the base rate in a pill. The tab is the page's, because its header and banner move with it.
 */
export function ExchangePanel({
  tab,
  onTab,
  tabKeys,
  styles = sharedStyles,
  swapIcon,
  stampInPill = false,
  sheetFieldLabels = false,
  tabClips = false,
}: ExchangePanelProps): JSX.Element {
  const lang = useLang();
  const exchange = useExchangeStore((s) => s.exchange);
  /** The sheet stores "금액"; the field's label is drawn "금액:". */
  const fieldLabel = (key: string, authored: Partial<Record<Lang, string>>): string => {
    const sheet = sheetFieldLabels ? tExact(key, lang) : '';
    return sheet ? `${sheet.replace(/\s*[:：]\s*$/, '')}:` : pick(authored, lang);
  };
  const amountLabel = fieldLabel('Exchange_desc_2', AMOUNT_LABEL);

  /* The calculator opens on USD → KRW with the amount EMPTY. The unit rate a
     seeded `1` used to show is already on the 기준 환율 pill above, so the seed
     bought nothing and cost the visitor a backspace before they could type;
     the field shows AMOUNT_PLACEHOLDER instead. */
  const [fromUnit, setFromUnit] = useState('USD');
  const [toUnit, setToUnit] = useState('KRW');
  const [digits, setDigits] = useState('');
  const [picker, setPicker] = useState<Picker>(null);
  const [keypad, setKeypad] = useState(false);

  /**
   * KRW per ONE unit of `unit`. The single place the (100) quote size is
   * divided out; `undefined` when the feed has no row for that currency.
   */
  const krwPerUnit = useMemo(() => {
    return (unit: string): number | undefined => {
      if (unit === 'KRW') return 1;
      const row = exchange?.rates.find((r) => r.code === unit);
      if (!row || !Number.isFinite(row.rate) || row.rate <= 0) return undefined;
      return row.rate / unitSize(unit);
    };
  }, [exchange]);

  const from = byUnit(fromUnit);
  const to = byUnit(toUnit);
  const fromRate = krwPerUnit(fromUnit);
  const toRate = krwPerUnit(toUnit);

  const convert = (value: number): number | undefined =>
    fromRate !== undefined && toRate !== undefined ? (value * fromRate) / toRate : undefined;

  const amount = Number(digits || '0');
  const result = convert(amount);
  const oneUnit = convert(1);

  const closeOverlays = (): void => {
    setPicker(null);
    setKeypad(false);
  };

  const openKeypad = (): void => {
    setPicker(null);
    setKeypad(true);
  };

  const openPicker = (which: Exclude<Picker, null>): void => {
    setKeypad(false);
    setPicker((cur) => (cur === which ? null : which));
  };

  const chooseCurrency = (unit: string): void => {
    if (picker === 'from') setFromUnit(unit);
    else if (picker === 'to') setToUnit(unit);
    setPicker(null);
  };

  const pressKey = (key: string): void => {
    // Capped so a leaned-on key can't overflow the 1050px value slot.
    setDigits((d) => (d.replace(/^0+/, '') + key).slice(0, MAX_DIGITS));
  };

  const backspace = (): void => setDigits((d) => d.slice(0, -1));

  /** Swap the two currencies; the typed amount stays as typed. */
  const swap = (): void => {
    setFromUnit(toUnit);
    setToUnit(fromUnit);
    closeOverlays();
  };

  const liveRows = CURRENCIES.filter((c) => c.unit !== 'KRW').map((c) => {
    const row = exchange?.rates.find((r) => r.code === c.unit);
    return { ...c, rateText: row ? `${row.rateText}${pick(WON, lang)}` : '—' };
  });

  const overlayOpen = keypad || picker !== null;

  /*
   * Low-reach: the whole calculator block rides one shift (--exchange-shift), and
   * everything else is a per-element class. The two tabs take DIFFERENT frame
   * shapes — 실시간 환율 drops the promo banner and starts its header at y116 so
   * the rate list gets the banner's height, while 환율계산기 keeps the banner
   * under the mode bar and starts at bar + 573 (the frame's y686).
   */
  const lowReach = useAccessibilityStore((s) => s.lowReach);
  const asOf = formatFetchedAt(exchange?.fetchedAt);

  return (
    <div className={lowReach ? styles.rootLow : undefined}>
      <div className={`${styles.tabs} ${lowReach ? styles.tabsLow : ''}`}>
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`${styles.tab} ${tab === t.id ? styles.tabActive : ''}`}
            aria-pressed={tab === t.id}
            onClick={() => {
              closeOverlays();
              onTab(t.id);
              /* VideoSubtitle_귀이 files a clip per TAB — see the 재생조건 column and the
                 Key#N entries in videoMap. */
              if (tabClips) void window.api.kiosk.setScreen(`exchange_${t.id}`);
            }}
          >
            {exchangeText(tabKeys[t.id], lang, t.label)}
          </button>
        ))}
      </div>

      {tab === 'calc' ? (
        <>
          <div className={`${styles.basePill} ${lowReach ? styles.basePillLow : ''}`}>
            <span className={styles.basePillLabel}>
              {exchangeText('Exchange_desc_1', lang, BASE_LABEL)}
            </span>
            <span className={styles.basePillRate}>
              {oneUnit === undefined
                ? `1 ${from.ccy} = — ${to.ccy}`
                : `1 ${from.ccy} = ${formatAmount(oneUnit)} ${to.ccy}`}
            </span>
            {stampInPill && asOf !== undefined && (
              <span className={styles.basePillStamp}>{pick(AS_OF, lang).replace('{t}', asOf)}</span>
            )}
          </div>
          {!stampInPill && asOf !== undefined && (
            <p className={styles.baseStamp}>{pick(AS_OF, lang).replace('{t}', asOf)}</p>
          )}

          {/* Closes whichever overlay is open. Sits under them, over everything
              else, so the fields below can't be tapped through it.

              `data-pad-dismiss` is what the barrier-free keypad's ✕ presses
              while either overlay is up, so ✕ closes the calculator's keypad or
              the currency picker before it means "leave this screen". See
              keypad/useJejuKeypad. */}
          {overlayOpen && (
            <button
              type="button"
              className={styles.backdrop}
              aria-label="닫기"
              data-pad-dismiss
              onClick={closeOverlays}
            />
          )}

          {/* ── 금액 ── */}
          <p className={`${styles.fieldLabel} ${styles.labelAmount}`}>{amountLabel}</p>
          <button
            type="button"
            className={`${styles.field} ${styles.fieldAmount}`}
            onClick={openKeypad}
            aria-label={amountLabel}
          />
          <p
            className={`${styles.value} ${styles.valueAmount} ${
              digits === '' ? styles.placeholder : ''
            }`}
          >
            {/* Caret LEADS the placeholder and TRAILS a typed number, which is
                where a real text input puts it in each state. */}
            {digits === '' ? (
              <>
                {keypad && <span className={styles.caretBar} />}
                {pick(AMOUNT_PLACEHOLDER, lang)}
              </>
            ) : (
              <>
                {groupDigits(digits)}
                {keypad && <span className={styles.caretBar} />}
              </>
            )}
          </p>
          <button
            type="button"
            className={`${styles.ccyBtn} ${styles.ccyAmount}`}
            onClick={() => openPicker('from')}
          >
            <img src={from.flag} alt="" className={styles.ccyFlag} draggable={false} />
            <span className={styles.ccyCode}>{from.ccy}</span>
          </button>
          <p className={`${styles.caret} ${styles.caretAmount}`}>▼</p>

          <button type="button" className={styles.swap} onClick={swap} aria-label="통화 바꾸기">
            {swapIcon ? (
              <img src={swapIcon} alt="" className={styles.swapImg} draggable={false} />
            ) : (
              <SwapIcon className={styles.swapImg} />
            )}
          </button>

          {/* ── 환전 ── */}
          <p className={`${styles.fieldLabel} ${styles.labelResult}`}>
            {fieldLabel('Exchange_desc_3', RESULT_LABEL)}
          </p>
          <div className={`${styles.field} ${styles.fieldResult}`} />
          <p
            className={`${styles.value} ${styles.valueResult} ${
              digits === '' ? styles.placeholder : ''
            }`}
          >
            {/* An empty 금액 leaves nothing to convert, so this shows its own
                hint rather than a 0. The '—' is still the MISSING-RATE case:
                an amount was typed but the feed has no row for the pair. */}
            {digits === ''
              ? pick(RESULT_PLACEHOLDER, lang)
              : result === undefined
                ? '—'
                : // The won has no smaller coin.
                  formatAmount(result, toUnit === 'KRW' ? 0 : 2)}
          </p>
          <button
            type="button"
            className={`${styles.ccyBtn} ${styles.ccyResult}`}
            onClick={() => openPicker('to')}
          >
            <img src={to.flag} alt="" className={styles.ccyFlag} draggable={false} />
            <span className={styles.ccyCode}>{to.ccy}</span>
          </button>
          <p className={`${styles.caret} ${styles.caretResult}`}>▼</p>

          {picker !== null && (
            <div
              className={`${styles.dropdown} ${picker === 'from' ? styles.dropdownAmount : styles.dropdownResult} ${lowReach && picker !== 'from' ? (styles.dropdownResultLow ?? '') : ''}`}
            >
              {CURRENCIES.map((c) => (
                <button
                  key={c.unit}
                  type="button"
                  className={styles.option}
                  onClick={() => chooseCurrency(c.unit)}
                >
                  <img src={c.flag} alt="" className={styles.ccyFlag} draggable={false} />
                  <span className={styles.ccyCode}>{c.ccy}</span>
                  {/* The closed button's ▼ follows the current pick into the
                      open panel (6219:99583) — it marks which row is selected. */}
                  {c.unit === (picker === 'from' ? fromUnit : toUnit) && (
                    <span className={styles.optionCaret} aria-hidden="true">
                      ▼
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}

          {keypad && (
            <div className={`${styles.keypad} ${lowReach ? styles.keypadLow : ''}`}>
              <div className={styles.keypadScrim} />
              <div className={styles.keys}>
                {[0, 1, 2].map((row) => (
                  <div key={row} className={styles.keyRow}>
                    {/* `data-vk-digit` — the barrier-free keypad's own number
                        keys type straight into this one, the same marker the
                        search keyboard carries. A visitor entering an amount
                        has a number pad under their hand; making them arrow
                        across this grid instead would be absurd. See
                        components/keypad/useJejuKeypad. */}
                    {KEYS.slice(row * 3, row * 3 + 3).map((k) => (
                      <button
                        key={k}
                        type="button"
                        className={styles.key}
                        data-vk-digit={k}
                        onClick={() => pressKey(k)}
                      >
                        {k}
                      </button>
                    ))}
                  </div>
                ))}
                <div className={`${styles.keyRow} ${styles.keyRowShort}`}>
                  <button
                    type="button"
                    className={styles.key}
                    data-vk-digit="0"
                    onClick={() => pressKey('0')}
                  >
                    0
                  </button>
                  <button
                    type="button"
                    className={styles.key}
                    onClick={backspace}
                    aria-label="지우기"
                  >
                    {jejuIconUrl('ico-backspace') && (
                      <img
                        src={jejuIconUrl('ico-backspace')}
                        alt=""
                        className={styles.keyIcon}
                        draggable={false}
                      />
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      ) : (
        <>
          {/* The snapshot's age, the same stamp the calculator wears inside its
              기준 환율 pill (6516:74148). Only drawn when there IS a snapshot —
              on the 환율 정보를 불러오지 못했습니다 screen it would be dating
              nothing. Standard layout only: the ♿ frame 6326:84606 starts its
              list at y816, flush under the header, with no room for it. */}
          {exchange && asOf !== undefined && !lowReach && (
            <p className={styles.liveStamp}>{pick(AS_OF, lang).replace('{t}', asOf)}</p>
          )}
          <div className={`${styles.liveScroll} ${lowReach ? styles.liveScrollLow : ''}`}>
            {exchange ? (
              <div className={styles.liveList}>
                {liveRows.map((r) => (
                  <div key={r.unit} className={styles.liveRow}>
                    <span className={styles.liveLeft}>
                      <img
                        src={r.flag}
                        alt=""
                        className={`${styles.ccyFlag} ${styles.liveFlag}`}
                        draggable={false}
                      />
                      <span className={styles.liveLabel}>{r.label}</span>
                    </span>
                    <span
                      className={`${styles.liveRate} ${lang !== 'ko' ? (styles.liveRateLong ?? '') : ''}`}
                    >
                      {r.rateText}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className={styles.empty}>{pick(NO_RATES, lang)}</p>
            )}
          </div>
        </>
      )}
    </div>
  );
}
