import { LAST_MINUTES_MS } from '../../../services/registration/registrationPhase';

export interface HoldInput {
  sending: boolean;
  /** The next waiting pick's opening on IS's clock; null when none waits. */
  nextPickAt: number | null;
  now: number;
}

/**
 * Whether the screen stays on (decision 13, spec "Keeping the screen on"):
 * from the last 15 minutes before an opening until every waiting pick has
 * been sent, a later faculty's opening included. `holding` is the last answer,
 * so a hold that began stays through the gap between two openings.
 * Closing Registrace ends it (the hook's cleanup).
 */
export function shouldHoldScreen(holding: boolean, s: HoldInput): boolean {
  if (s.sending) return true;
  if (s.nextPickAt === null) return false;
  return holding || s.nextPickAt - s.now <= LAST_MINUTES_MS;
}
