import { lotteIconUrl } from '@renderer/assets/icons/lotte';
import { VOICE_TOGGLE_EVENT, useVoiceStore } from '@layouts/components/voice/voiceStore';

/**
 * The 음성 안내 art for the voice state, as 제주's rail draws it (VoiceToggle): a white disc in a
 * red ring with a red speaker, crossed out while voice is off and sounding while it is on
 * (2026-12-10).
 */
export const lotteVoiceIcon = (on: boolean): string | undefined =>
  lotteIconUrl(on ? 'rail-voice-on' : 'rail-voice-off');

/**
 * The 음성 안내 on/off button on the 롯데 rail (home) and on every page (LottePageFrame). The one
 * way to turn voice on by touch; useJejuVoice (mounted by LotteKiosk) owns what turning it on and
 * off says. The art itself shows the state (lotteVoiceIcon), so the button draws no ring.
 */
export function LotteVoiceButton({ className }: { className?: string }): JSX.Element | null {
  const on = useVoiceStore((s) => s.on);
  const icon = lotteVoiceIcon(on);
  if (!icon) return null;
  return (
    <button
      type="button"
      className={className}
      onClick={() => window.dispatchEvent(new Event(VOICE_TOGGLE_EVENT))}
      aria-label="음성 안내"
      aria-pressed={on}
    >
      <img src={icon} alt="" draggable={false} />
    </button>
  );
}
