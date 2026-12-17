/**
 * Resolver for the art every site's home draws the same: 환율 · 지도 · 교통안내 · TAX-FREE, as
 * 300×300 plates with the colour baked in (2026-12-17). Change a file here and every site follows;
 * never add a site's own copy. 화성's 전국도로교통상황 card keeps its car: it is road traffic, not
 * public transport.
 *
 * The first three are 인사동's renewal exports. TAX-FREE is 오색시장's export of the same drawing:
 * 인사동's had stray red marks around the tag.
 */
const modules = import.meta.glob('./*.{png,svg}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

/** Returns the URL for a common icon by base name (`common-exchange`), or undefined if absent. */
export function commonIconUrl(name: string): string | undefined {
  return modules[`./${name}.png`] ?? modules[`./${name}.svg`];
}
