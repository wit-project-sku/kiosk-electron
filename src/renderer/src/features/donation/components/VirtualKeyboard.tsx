import { useState } from 'react';
import { IconDelete, IconGlobe, IconShift } from './Icon';
import './VirtualKeyboard.css';
import { useDonationText } from '../i18n/useDonationText';

type KeyboardLayout = 'korean' | 'english';

const ROW1 = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];
const KO_ROW2 = ['ㅂ', 'ㅈ', 'ㄷ', 'ㄱ', 'ㅅ', 'ㅛ', 'ㅕ', 'ㅑ', 'ㅐ', 'ㅔ'];
const KO_ROW3 = ['ㅁ', 'ㄴ', 'ㅇ', 'ㄹ', 'ㅎ', 'ㅗ', 'ㅓ', 'ㅏ', 'ㅣ'];
const KO_ROW4 = ['ㅋ', 'ㅌ', 'ㅊ', 'ㅍ', 'ㅠ', 'ㅜ', 'ㅡ'];
const EN_ROW2 = ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'];
const EN_ROW3 = ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'];
const EN_ROW4 = ['z', 'x', 'c', 'v', 'b', 'n', 'm', ',', '.'];

interface VirtualKeyboardProps {
  onKeyPress: (key: string) => void;
  onBackspace: () => void;
  onSpace: () => void;
}

export function VirtualKeyboard({ onKeyPress, onBackspace, onSpace }: VirtualKeyboardProps) {
  const { t, lang } = useDonationText();
  // Hangul for a Korean visitor, the English layout for everyone else.
  const [layout, setLayout] = useState<KeyboardLayout>(lang === 'ko' ? 'korean' : 'english');
  const [shift, setShift] = useState(false);

  const toggleLayout = () => {
    setLayout((current) => (current === 'korean' ? 'english' : 'korean'));
    setShift(false);
  };

  const formatKey = (key: string) => {
    if (layout === 'english' && shift && /[a-z]/.test(key)) {
      return key.toUpperCase();
    }
    return key;
  };

  const handleKeyPress = (key: string) => {
    onKeyPress(formatKey(key));
    if (layout === 'english' && shift) {
      setShift(false);
    }
  };

  const row2 = layout === 'korean' ? KO_ROW2 : EN_ROW2;
  const row3 = layout === 'korean' ? KO_ROW3 : EN_ROW3;
  const row4 = layout === 'korean' ? KO_ROW4 : EN_ROW4;

  return (
    <div className="virtual-keyboard">
      <div className="virtual-keyboard__row">
        {ROW1.map((key) => (
          <button
            key={key}
            type="button"
            className="virtual-keyboard__key"
            onClick={() => handleKeyPress(key)}
          >
            {key}
          </button>
        ))}
        <button
          type="button"
          className="virtual-keyboard__key virtual-keyboard__key--special virtual-keyboard__key--backspace"
          onClick={onBackspace}
          aria-label={t('Donation_Keyboard_Delete')}
        >
          <IconDelete size={72} strokeWidth={2.4} />
        </button>
      </div>

      <div className="virtual-keyboard__row virtual-keyboard__row--narrow">
        {row2.map((key) => (
          <button
            key={`${layout}-r2-${key}`}
            type="button"
            className="virtual-keyboard__key"
            onClick={() => handleKeyPress(key)}
          >
            {formatKey(key)}
          </button>
        ))}
      </div>

      <div className="virtual-keyboard__row virtual-keyboard__row--middle">
        {row3.map((key) => (
          <button
            key={`${layout}-r3-${key}`}
            type="button"
            className="virtual-keyboard__key"
            onClick={() => handleKeyPress(key)}
          >
            {formatKey(key)}
          </button>
        ))}
        <button
          type="button"
          className="virtual-keyboard__key virtual-keyboard__key--return"
          onClick={() => onKeyPress('\n')}
          aria-label={t('Donation_Keyboard_Enter')}
        >
          ↵
        </button>
      </div>

      <div className="virtual-keyboard__row virtual-keyboard__row--bottom">
        <button
          type="button"
          className={`virtual-keyboard__key virtual-keyboard__key--special${layout === 'english' && shift ? ' virtual-keyboard__key--active' : ''}`}
          onClick={() => layout === 'english' && setShift((current) => !current)}
          aria-label={t(
            layout === 'english' ? 'Donation_Keyboard_Shift' : 'Donation_Keyboard_ShiftKorean',
          )}
          aria-pressed={layout === 'english' ? shift : undefined}
        >
          <IconShift size={68} strokeWidth={2.4} />
        </button>
        {row4.map((key) => (
          <button
            key={`${layout}-r4-${key}`}
            type="button"
            className="virtual-keyboard__key"
            onClick={() => handleKeyPress(key)}
          >
            {formatKey(key)}
          </button>
        ))}
      </div>

      <div className="virtual-keyboard__row virtual-keyboard__row--space">
        <button
          type="button"
          className={`virtual-keyboard__key virtual-keyboard__key--globe${layout === 'english' ? ' virtual-keyboard__key--active' : ''}`}
          onClick={toggleLayout}
          aria-label={t(
            layout === 'korean' ? 'Donation_Keyboard_ToEnglish' : 'Donation_Keyboard_ToKorean',
          )}
          aria-pressed={layout === 'english'}
        >
          <IconGlobe size={72} strokeWidth={2.4} />
        </button>
        <button
          type="button"
          className="virtual-keyboard__key virtual-keyboard__key--spacebar"
          onClick={onSpace}
        >
          Space
        </button>
      </div>
    </div>
  );
}
