import { useNavigate, type NavigateFunction } from 'react-router-dom';

/**
 * The web app's navigate kept `?location=` / `?kiosk=` on every route. Inside the
 * kiosk app those come from the kiosk itself, so this is plain navigate; the hook
 * stays so the pages keep their calls.
 */
export function useAppNavigate(): NavigateFunction {
  return useNavigate();
}
