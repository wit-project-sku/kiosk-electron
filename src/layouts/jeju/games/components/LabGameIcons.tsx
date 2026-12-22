/**
 * Menu icons for the games only the lab branch (advanced-ui) carries.
 *
 * Same line style as GameIcons. A file of its own so updates from sub-dev never
 * conflict here.
 */
interface IconProps {
  size?: number;
  className?: string;
}

const base = (size: number) => ({
  width: size,
  height: size,
  viewBox: '0 0 48 48',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 3,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
});

/** 감귤 받기 — a tangerine with its leaf. */
export function TangerineIcon({ size = 48, className }: IconProps): JSX.Element {
  return (
    <svg {...base(size)} className={className}>
      <circle cx="24" cy="28" r="14" />
      <path d="M24 14v-4M24 12c3-6 9-7 13-5-2 5-7 7-13 5z" />
    </svg>
  );
}

/** 감귤 찾기 — an upturned 옹기. */
export function OnggiIcon({ size = 48, className }: IconProps): JSX.Element {
  return (
    <svg {...base(size)} className={className}>
      <path d="M17 8h14M15 14h18M17 8l-2 6c-6 5-8 11-6 18l3 8h24l3-8c2-7 0-13-6-18l-2-6" />
      <path d="M10 26h28" />
    </svg>
  );
}

/** 손으로 감귤 받기 — a tangerine falling to an open basket. */
export function HandCatchIcon({ size = 48, className }: IconProps): JSX.Element {
  return (
    <svg {...base(size)} className={className}>
      <circle cx="24" cy="11" r="6" />
      <path d="M24 21v4M7 28h34l-4 14H11z" />
    </svg>
  );
}
