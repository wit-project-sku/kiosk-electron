/** Art of the On Air screens, exported from Figma (page 오늘의 사연(On Air), 2026-12-28). */
const modules = import.meta.glob('../../../renderer/src/assets/onair/*.{svg,webp}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

const urls = new Map(
  Object.entries(modules).map(([path, url]) => [path.replace(/^.*\/|\.\w+$/g, ''), url]),
);

export const onAirUrl = (name: string): string | undefined => urls.get(name);
