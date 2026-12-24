import type { ComponentType, CSSProperties, ReactNode } from 'react';
import type { KioskController } from '@renderer/hooks/useKioskController';

export type FillmeScreen = 'intro' | 'capture' | 'info' | 'analyzing' | 'result';

/** What the FillMe flow needs from a venue's page chrome. */
export interface FillmeFrameProps {
  controller: KioskController;
  title: string;
  subtitle?: string;
  onBack?: () => void;
  showBanner?: boolean;
  /** ♿: this screen has no room to drop by the mode bar too, so the banner is cropped under it. */
  lowReachTight?: boolean;
  /** Grey out 홈/뒤로 and make them inert while the analysis is in flight. */
  navDisabled?: boolean;
  children?: ReactNode;
}

/** Name and colours of the result image a visitor takes home by QR. */
export interface FillmeShareBrand {
  name: string;
  primary: string;
  ground: string;
  tint: string;
}

/** Everything that differs between the venues sharing this flow (제주 · 롯데 · 혜화). */
export interface FillmeVenue {
  Frame: ComponentType<FillmeFrameProps>;
  /** 음성 안내 per step; null where the venue has no voice script. */
  voiceIntros: Record<FillmeScreen, readonly string[]> | null;
  share: FillmeShareBrand;
  /** Overrides for the colour variables in FillmeFlow.module.css. */
  vars?: CSSProperties;
}
