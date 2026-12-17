/** The course screens' icons (Figma 7519:74999 · 75178 · 7507:40331), in the site's main colour. */
interface IconProps {
  className?: string;
}

export function ArrowIcon({ className }: IconProps): JSX.Element {
  return (
    <svg viewBox="0 0 90 90" className={className} fill="none" aria-hidden="true">
      <circle
        cx="45"
        cy="45"
        r="42.855"
        fill="#fff"
        stroke="var(--kiosk-primary)"
        strokeWidth="4.29"
      />
      <path
        d="M38.25 64.126L57.375 45.001L38.25 25.876"
        stroke="var(--kiosk-primary)"
        strokeWidth="6.435"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function RefreshIcon({ className }: IconProps): JSX.Element {
  return (
    <svg viewBox="0 0 96 96" className={className} fill="none" aria-hidden="true">
      <path
        d="M24 48C24 41.6348 26.5286 35.5303 31.0294 31.0294C35.5303 26.5286 41.6348 24 48 24C54.7095 24.0252 61.1494 26.6433 65.9733 31.3067L72 37.3333M58.6667 37.3333H72V24M72 48C72 54.3652 69.4714 60.4697 64.9706 64.9706C60.4697 69.4714 54.3652 72 48 72C41.2905 71.9748 34.8506 69.3567 30.0267 64.6933L24 58.6667M24 72V58.6667H37.3333"
        stroke="var(--kiosk-primary)"
        strokeWidth="5"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** 머무는 시간 — three rising bars. */
export function DwellIcon({ className }: IconProps): JSX.Element {
  return (
    <svg viewBox="0 0 58 58" className={className} aria-hidden="true">
      <path d="M11.5 31V49M25.5 20V49M38.5 8V49" stroke="var(--kiosk-primary)" strokeWidth="7" />
    </svg>
  );
}
