import { useEffect, useState } from 'react';

const HALF_MINUTE_MS = 30_000;

/** The time now, read again every `tickMs`: often enough for a clock that shows minutes. */
export function useNow(tickMs = HALF_MINUTE_MS): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), tickMs);
    return () => clearInterval(id);
  }, [tickMs]);
  return now;
}
