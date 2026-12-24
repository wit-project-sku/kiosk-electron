/** A tag as its pill shows it: one leading '#', or '' for an empty cell. */
export function hashPill(raw: string): string {
  const bare = raw.replace(/^#+/, '').trim();
  return bare ? `#${bare}` : '';
}
