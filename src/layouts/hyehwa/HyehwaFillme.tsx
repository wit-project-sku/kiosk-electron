import type { CSSProperties } from 'react';
import type { KioskController } from '@renderer/hooks/useKioskController';
import { FillmeFlow } from '@layouts/fillme/FillmeFlow';
import type { FillmeVenue } from '@layouts/fillme/venue';
import { HyehwaPageFrame } from './HyehwaPageFrame';

const HYEHWA_VENUE: FillmeVenue = {
  Frame: HyehwaPageFrame,
  // 혜화 has no voice script yet.
  voiceIntros: null,
  share: { name: 'HYEHWA', primary: '#00584E', ground: '#F0FFF7', tint: '#DBFFEB' },
  vars: {
    '--primary-tint': '#F0FFF7',
    '--primary-line': '#99BCB8',
    '--soft': '#DBFFEB',
    '--beige': '#DBFFEB',
    '--beige-2': '#E3F3EA',
    '--ink': '#2A2320',
    '--art-filter': 'hue-rotate(-28deg) saturate(1.2)',
    '--shadow-rgb': '0, 88, 78',
    '--glow-rgb': '0, 88, 78',
    '--scan-from': '#FAFFFC',
    '--scan-to': '#DBFFEB',
    '--spinner-track': '#CCDEDC',
  } as CSSProperties,
};

/** 스마트 헬스케어 (FillMe) in the 혜화 frame and colours. */
export function HyehwaFillme({ controller }: { controller: KioskController }): JSX.Element {
  return <FillmeFlow controller={controller} venue={HYEHWA_VENUE} />;
}
