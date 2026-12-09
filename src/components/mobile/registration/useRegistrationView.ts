import { useMemo } from 'react';
import { useAppStore } from '../../../store/useAppStore';
import { useStudyPlan } from '../../../hooks/useStudyPlan';
import {
  computeNeeds,
  stillMissing,
  type GroupNeed,
} from '../../../services/registration/requirements';
import { isTime, nextOpening, pickOpensAt } from '../../../services/registration/opensAt';
import { isClock } from '../../../services/registration/registrationSender';
import type { RegWindow } from '../../../api/registration/types';
import { LAST_MINUTES_MS } from './format';

export type BannerState =
  | { kind: 'loading' }
  | { kind: 'before'; window: RegWindow; at: number; hasPicks: boolean }
  | { kind: 'open'; end: string | null }
  | { kind: 'sending'; attempt: number; elapsedMs: number }
  | { kind: 'unsent' }
  | { kind: 'refused'; names: string[] }
  | { kind: 'added'; names: string[] };

/** What Registrace draws, derived from the slice (no fetching here). */
export function useRegistrationView() {
  const r = useAppStore((s) => s.registration);
  // Subscribed for the once-a-second pulse that moves the countdown.
  useAppStore((s) => s.now);
  const studyPlan = useStudyPlan();
  const now = isClock(r.clockOffset);
  const windows = useMemo(() => r.page?.windows ?? [], [r.page]);
  const arch = useMemo(() => r.page?.arch ?? [], [r.page]);

  const needs: GroupNeed[] | null = useMemo(
    () => (r.plan ? computeNeeds(r.plan, arch, r.picks, studyPlan) : null),
    [r.plan, arch, r.picks, studyPlan]
  );

  const nextPickAt = useMemo(() => {
    const times = r.picks
      .filter((p) => !r.send.unsent.includes(p.code))
      .map((p) => pickOpensAt(p, windows, now))
      .filter((t): t is number => t !== null && t > now);
    return times.length ? Math.min(...times) : null;
  }, [r.picks, r.send.unsent, windows, now]);

  // The student's own faculty: where IS's compulsory subjects come from.
  const home = arch.find((a) => a.required)?.faculty ?? r.plan?.groups[0]?.subjects[0]?.faculty;
  const homeWindow = windows.find((w) => w.faculty === home);
  const upcoming =
    homeWindow && !homeWindow.open && (isTime(homeWindow.start) ?? 0) > now
      ? homeWindow
      : homeWindow?.open
        ? null
        : nextOpening(windows, now);
  const ownOpen = homeWindow?.open ? homeWindow : windows.find((w) => w.open);
  const soon = nextPickAt !== null && nextPickAt - now <= LAST_MINUTES_MS;
  let banner: BannerState;
  if (!r.page) banner = { kind: 'loading' };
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
      ? { kind: 'before', window: w, at: nextPickAt, hasPicks: true }
      : { kind: 'open', end: null };
  } else if (upcoming && r.picks.length === 0)
    banner = {
      kind: 'before',
      window: upcoming,
      at: isTime(upcoming.start) ?? now,
      hasPicks: false,
    };
  else banner = { kind: 'open', end: ownOpen?.end ?? null };

  const missing = needs ? stillMissing(needs) : [];
  const semesterCredits =
    arch.reduce((n, a) => n + a.credits, 0) + r.picks.reduce((n, p) => n + p.credits, 0);
  const lastEnd = windows.map((w) => w.end).sort((a, b) => (isTime(b) ?? 0) - (isTime(a) ?? 0))[0];

  return {
    r,
    now,
    windows,
    arch,
    needs,
    missing,
    banner,
    semesterCredits,
    lastEnd,
    studyPlan,
    nextPickAt,
  };
}
