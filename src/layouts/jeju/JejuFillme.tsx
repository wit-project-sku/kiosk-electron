import type { CSSProperties } from 'react';
import type { KioskController } from '@renderer/hooks/useKioskController';
import { FillmeFlow } from '@layouts/fillme/FillmeFlow';
import type { FillmeVenue } from '@layouts/fillme/venue';
import { JejuPageFrame } from './JejuPageFrame';

const JEJU_VENUE: FillmeVenue = {
  Frame: JejuPageFrame,
  /** 정보 입력 adds that what is typed is never read aloud. */
  voiceIntros: {
    intro: ['fillme.start'],
    capture: ['fillme.capture'],
    info: ['fillme.info', 'global.privacy.notice'],
    analyzing: ['fillme.analyzing'],
    result: ['fillme.result'],
  },
  share: { name: 'JEJU', primary: '#FF7F0F', ground: '#F5F1EF', tint: '#FFF1E4' },
  // Every other colour of the flow defaults to 제주's.
  vars: { '--progress': '#fd7e14' } as CSSProperties,
};

/** 스마트 헬스케어 (FillMe) in the 제주 frame and colours. */
export function JejuFillme({ controller }: { controller: KioskController }): JSX.Element {
  return <FillmeFlow controller={controller} venue={JEJU_VENUE} />;
}
