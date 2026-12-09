import type { AppState } from '../../types';
import { logError } from '../../../utils/reportError';
import type { RegPick, RegistrationState } from './registrationTypes';

/** The Date header has 1 s resolution: below this the phone's clock is the better one. */
const CLOCK_TRUST_MS = 1_500;

/** One read of registrace.pl: the windows, the arch, IS's clock, the study. */
export function makeReadPage(
  get: () => AppState,
  patch: (p: Partial<RegistrationState>) => void,
  persistPicks: (picks: RegPick[]) => void
): () => Promise<void> {
  return async () => {
    patch({ loading: true, error: false });
    try {
      const io = get().registrationIo;
      // Follows the study the app has selected now (Claude's call 5).
      const studium = await io.studium();
      if (!studium) throw new Error('no studium');
      const startedAt = Date.now();
      const res = await io.loadPage(studium);
      // The Date header is floored to the second: +500 ms is its expected middle.
      const offset = res.serverDate !== null ? res.serverDate + 500 - res.midpoint : 0;
      const prev = get().registration;
      const keep = prev.studium === studium ? (prev.page?.predaneObdobi ?? '') : '';
      // Picks belong to the study they were made in: never send them in another.
      const picks = prev.picks.filter((p) => !p.studium || p.studium === studium);
      patch({
        page: { ...res.value, predaneObdobi: res.value.predaneObdobi || keep },
        fetchedAt: Date.now(),
        readStartedAt: startedAt,
        // IS's own word now covers every žádost answered before this read began.
        exemptionSent: get().registration.exemptionSent.filter((l) => l.at > startedAt),
        loading: false,
        studium,
        picks,
        ...(prev.studium !== studium ? { plan: null } : {}),
        clockOffset: Math.abs(offset) > CLOCK_TRUST_MS ? offset : 0,
      });
      if (picks.length !== prev.picks.length) persistPicks(picks);
    } catch (e) {
      logError('Registration.load', e);
      patch({ loading: false, error: true });
    }
  };
}
