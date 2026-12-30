/** The same items in random order (Fisher–Yates), as a new array. */
export function shuffled<T>(items: readonly T[]): T[] {
  const dealt = [...items];
  for (let i = dealt.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [dealt[i], dealt[j]] = [dealt[j]!, dealt[i]!];
  }
  return dealt;
}
