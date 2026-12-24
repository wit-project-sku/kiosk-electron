/**
 * Resolver for 혜화 (W015) art — 인사동's button shapes. home-btn, back-arrow and nav-camera are
 * repainted in the 혜화 colours (#00584E plate, white glyph); nav-kdrama keeps its original colours
 * (requested 2026-12-16), with only the grey sheet behind the corners removed. The restroom button
 * uses the kiosks' common icon (icons/common/restroom.png). bg is the page illustration of every
 * 혜화 screen, reduced to the artboard's 2160×3840 (the 6480×11520 original is 32 MB; 2026-12-21). Its
 * 26% opacity is in the file, over the theme's #F0FFF7.
 * tile-* are pictures of the home's tiles, at twice their drawn 300;
 * card-ai is its 뭐하지 robot, drawn 238 wide; card-play the 연극 안내 tickets, cut to the art. location-pin-light is the pin on the dark 사연 page.
 */
const modules = import.meta.glob('./*.{png,svg,webp}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

/** Returns the URL for an exported icon by base name, or undefined if absent. */
export function hyehwaIconUrl(name: string): string | undefined {
  return modules[`./${name}.png`] ?? modules[`./${name}.svg`] ?? modules[`./${name}.webp`];
}
