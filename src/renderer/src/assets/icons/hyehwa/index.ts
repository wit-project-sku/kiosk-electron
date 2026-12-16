/**
 * Resolver for 혜화 (W015) art — 인사동's button shapes. home-btn, back-arrow and nav-camera are
 * repainted in the 혜화 colours (#2C8853 plate, white glyph); nav-kdrama and nav-restroom keep their
 * original colours (requested 2026-12-16), with only the grey sheet behind the corners removed.
 */
const modules = import.meta.glob('./*.{png,svg}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

/** Returns the URL for an exported icon by base name, or undefined if absent. */
export function hyehwaIconUrl(name: string): string | undefined {
  return modules[`./${name}.png`] ?? modules[`./${name}.svg`];
}
