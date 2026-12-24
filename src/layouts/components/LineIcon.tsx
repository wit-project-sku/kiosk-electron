import styles from './LineIcon.module.css';

/**
 * One-colour line art in the site colour (--kiosk-primary): the SVG is used as a mask, so one file
 * draws in every site's colour. Size it through `className`.
 */
export function LineIcon({ src, className }: { src: string; className?: string }): JSX.Element {
  return (
    <span
      className={className ? `${styles.lineIcon} ${className}` : styles.lineIcon}
      style={{ maskImage: `url("${src}")` }}
    />
  );
}
