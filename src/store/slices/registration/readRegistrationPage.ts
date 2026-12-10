import type { AppState } from '../../types';
import { logError } from '../../../utils/reportError';
import type { RegPick, RegistrationState } from './registrationTypes';
import { nextReadSeq, settleLocks } from './exemptionLocks';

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
      const readSeq = nextReadSeq();
      const res = await io.loadPage(studium);
      // No arch on a signed-in page: an IS error page under load. A real
      // sign-out never gets here (the transport throws sessionExpired for a page
      // without logout.pl), so keep what was read before and leave the session be.
      if (res.value.arch === null) {
        patch({ loading: false, error: !get().registration.page });
        return;
      }
      // The Date header is floored to the second: +500 ms is its expected middle.
      const offset = res.serverDate !== null ? res.serverDate + 500 - res.midpoint : 0;
      const prev = get().registration;
      const keep = prev.studium === studium ? (prev.page?.predaneObdobi ?? '') : '';
      // Picks belong to the study and the period they were made in: never send
      // them in another. A pick goes only once no window IS lists is of its period;
      // with no window listed yet, all stay.
      const periods = new Set(res.value.windows.map((w) => w.period));
      const picks = prev.picks.filter(
        (p) =>
          (!p.studium || p.studium === studium) &&
          (!p.period || periods.size === 0 || periods.has(p.period))
      );
      patch({
        page: { ...res.value, predaneObdobi: res.value.predaneObdobi || keep },
        fetchedAt: Date.now(),
        readSeq,
        exemptionSent: settleLocks(get().registration.exemptionSent, res.value, readSeq),
        loading: false,
        studium,
        picks,
        ...(prev.studium !== studium ? { plan: null } : {}),
        clockOffset: Math.abs(offset) > CLOCK_TRUST_MS ? offset : 0,
        // No Date header: the send runs on the phone's clock, and the screen says so.
        clockFromPhone: res.serverDate === null,
        sessionLost: false,
      });
      if (picks.length !== prev.picks.length) persistPicks(picks);
      // Předměty's card: what IS lists now, so a subject re-enrolled drops off.
      if (res.value.unfinished) get().setUnfinishedSubjects(res.value.unfinished);
    } catch (e) {
      logError('Registration.load', e);
      const expired = (e as { sessionExpired?: boolean } | null)?.sessionExpired === true;
      patch({ loading: false, error: true, ...(expired ? { sessionLost: true } : {}) });
    }
  };
}
