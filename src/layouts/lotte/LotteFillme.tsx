import type { CSSProperties } from 'react';
import type { KioskController } from '@renderer/hooks/useKioskController';
import { FillmeFlow } from '@layouts/fillme/FillmeFlow';
import type { FillmeVenue } from '@layouts/fillme/venue';
import { LottePageFrame } from './LottePageFrame';

const LOTTE_VENUE: FillmeVenue = {
  Frame: LottePageFrame,
  /** The 롯데 sheet's Text-to-speech_Script. 정보 입력 adds that what is typed is never read aloud. */
  voiceIntros: {
    intro: ['lotte.fillme.start'],
    capture: ['lotte.fillme.capture'],
    info: ['lotte.fillme.info', 'global.privacy.notice'],
    analyzing: ['lotte.fillme.analyzing'],
    result: ['lotte.fillme.result'],
  },
  share: { name: 'LOTTE', primary: '#DA291C', ground: '#F3EEE7', tint: '#FFF1E4' },
  vars: {
    '--primary-tint': '#FBEDEB',
    '--primary-line': '#F0B8B3',
    '--soft': '#F6E3E0',
    '--ink': '#2A2320',
    '--beige': '#F3EEE7',
    // The step glyphs are orange exports; turned to the red palette until 롯데 art exists.
    '--art-filter': 'hue-rotate(-28deg) saturate(1.2)',
  } as CSSProperties,
};

/** 스마트 헬스케어 (FillMe) in the 롯데 frame and colours. */
export function LotteFillme({ controller }: { controller: KioskController }): JSX.Element {
  return <FillmeFlow controller={controller} venue={LOTTE_VENUE} />;
}
