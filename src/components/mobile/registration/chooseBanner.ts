import type { RegistrationState } from '../../../store/slices/registration/registrationTypes';
import { isTime, nextOpening } from '../../../services/registration/opensAt';
import type { RegWindow } from '../../../api/registration/types';
import { homeFaculty } from '../../../services/registration/homeFaculty';
import { LAST_MINUTES_MS } from '../../../services/registration/registrationPhase';

export type BannerState =
  | { kind: 'loading' }
  /** The IS session expired while picks wait: nothing goes out until sign-in. */
  | { kind: 'signedOut'; at: number | null }
  | {
      kind: 'before';
      window: RegWindow;
      at: number;
      hasPicks: boolean;
      /** IS sent no Date header: the countdown is the phone's own clock. */
      phoneClock: boolean;
    }
  | { kind: 'open'; end: string | null }
  | { kind: 'sending'; attempt: number; elapsedMs: number }
  | { kind: 'unsent' }
  | { kind: 'refused'; names: string[] }
  | { kind: 'added'; names: string[] };

/** Which status Registrace shows on top (mockup 1b–1d, 3a–3d), from the slice alone. */
export function chooseBanner(
  r: RegistrationState,
  now: number,
  nextPickAt: number | null
): BannerState {
  const windows = r.page?.windows ?? [];
  const home = homeFaculty(r);
  // Only a known faculty has a window: an unknown one must not match a window IS gave none for.
  const homeWindow = home ? windows.find((w) => w.faculty === home) : undefined;
  const upcoming =
    homeWindow && !homeWindow.open && (isTime(homeWindow.start) ?? 0) > now
      ? homeWindow
      : homeWindow?.open
        ? null
        : nextOpening(windows, now);
  const ownOpen = homeWindow?.open ? homeWindow : windows.find((w) => w.open);
  const soon = nextPickAt !== null && nextPickAt - now <= LAST_MINUTES_MS;
  let banner: BannerState;
  // An expired login beats every other state, a failed first read and a send
  // left unsent included: until the student signs in, nothing goes out.
  if (r.sessionLost && r.picks.length > 0) banner = { kind: 'signedOut', at: nextPickAt };
  else if (!r.page) banner = { kind: 'loading' };
  else if (r.send.phase === 'sending')
    banner = {
      kind: 'sending',
      attempt: Math.max(1, r.send.attempt),
      elapsedMs: r.send.startedAt ? Math.max(0, now - r.send.startedAt) : 0,
    };
  // In the last 15 minutes the countdown wins over an earlier result, so the
  // student sees that the next send is coming (and the screen stays on).
  else if (r.send.phase === 'unsent' && !soon) banner = { kind: 'unsent' };
  else if (r.refused.length > 0 && !soon)
    banner = { kind: 'refused', names: r.refused.map((x) => x.name) };
  else if (r.added.length > 0 && r.picks.length === 0) banner = { kind: 'added', names: r.added };
  else if (nextPickAt !== null) {
    const w = windows.find((x) => isTime(x.start) === nextPickAt) ?? upcoming;
    banner = w
      ? { kind: 'before', window: w, at: nextPickAt, hasPicks: true, phoneClock: r.clockFromPhone }
      : { kind: 'open', end: null };
  } else if (upcoming && r.picks.length === 0)
    banner = {
      kind: 'before',
      window: upcoming,
      at: isTime(upcoming.start) ?? now,
      hasPicks: false,
      phoneClock: r.clockFromPhone,
    };
  else banner = { kind: 'open', end: ownOpen?.end ?? null };

  return banner;
}
