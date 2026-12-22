/**
 * 손 인식 진단 표시 — 개발 모드(DEV_MODE)·테스트기(W007)·개발 빌드에서만 보인다.
 * 손톱 카메라 미리보기 칸 왼쪽 위에 작은 글씨로 모델 상태·손 신뢰도·변화량·폴백 여부를 띄운다.
 * 방문객 화면(운영 키오스크)에는 나오지 않는다.
 */
import type { JSX } from 'react';
import { useKioskStore } from '@renderer/store/kioskStore';
import type { NailShotDiag } from './waitForNailShot';

/** 진단 표시·자세한 로그를 켤지 — 지점 전환 단추(KioskSwitcher)와 같은 조건. */
export function useHandDiagEnabled(): boolean {
  const devMode = useKioskStore((s) => s.devMode);
  const testRig = useKioskStore((s) => s.config.testRig === true);
  return devMode || testRig || import.meta.env.DEV;
}

const fmt = (n: number): string => n.toFixed(2);

export function HandGateDiag({ diag }: { diag: NailShotDiag | null }): JSX.Element | null {
  if (!diag) return null;
  const { view, sample, reason, cancels } = diag;
  const state = view.kind === 'countdown' ? `countdown ${view.count}` : view.kind;
  return (
    <div
      data-testid="fillme-hand-diag"
      style={{
        position: 'absolute',
        left: 24,
        top: 24,
        zIndex: 5,
        padding: '10px 18px',
        borderRadius: 12,
        background: 'rgba(0, 0, 0, 0.62)',
        color: '#fff',
        font: '500 28px/1.35 ui-monospace, Menlo, Consolas, monospace',
        whiteSpace: 'pre',
        pointerEvents: 'none',
      }}
    >
      {`model ${sample?.status ?? 'off'} · ${view.mode}${view.mode === 'timer' ? ` (${reason})` : ''}\n` +
        `hand ${sample?.present ? 'YES' : 'no'} · n ${sample?.hands ?? 0} · score ${fmt(sample?.score ?? 0)}\n` +
        `change ${fmt(sample?.change ?? 0)} · ${sample?.fps ?? 0} fps · ${state} · cancel ${cancels}`}
    </div>
  );
}
