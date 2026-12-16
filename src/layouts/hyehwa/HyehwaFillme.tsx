import type { CSSProperties } from 'react';
import type { KioskController } from '@renderer/hooks/useKioskController';
import { LotteFillme } from '../lotte/fillme/LotteFillme';
import type { FillmeVenue } from '../lotte/fillme/venue';
import { HyehwaPageFrame } from './HyehwaPageFrame';

const HYEHWA_VENUE: FillmeVenue = {
  Frame: HyehwaPageFrame,
  // 혜화 has no voice script yet.
  voiceIntros: null,
  share: { name: 'HYEHWA', primary: '#2C8853', ground: '#F0FFF7', tint: '#DBFFEB' },
  vars: {
    '--primary-tint': '#F0FFF7',
    '--primary-line': '#A9D9BE',
    '--soft': '#DBFFEB',
    '--beige': '#DBFFEB',
    '--beige-2': '#E3F3EA',
    '--shadow-rgb': '44, 136, 83',
    '--glow-rgb': '44, 136, 83',
    '--scan-from': '#FAFFFC',
    '--scan-to': '#DBFFEB',
    '--spinner-track': '#BFE6CF',
  } as CSSProperties,
};

/** 스마트 헬스케어 (FillMe) — 롯데's flow in the 혜화 frame and colours. */
export function HyehwaFillme({ controller }: { controller: KioskController }): JSX.Element {
  return <LotteFillme controller={controller} venue={HYEHWA_VENUE} />;
}
