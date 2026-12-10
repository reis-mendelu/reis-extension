import type { AppSlice } from '../types';
import { IndexedDBService } from '../../services/storage';
import { logError } from '../../utils/reportError';
import { trackFeatureSignal } from '../../api/featureUsage';
import {
  armRegistrationSender,
  type SenderHost,
} from '../../services/registration/registrationSender';
import { defaultRegistrationIo } from './registration/defaultRegistrationIo';
import { makeReadPage } from './registration/readRegistrationPage';
import { makeRemoveFromArch } from './registration/removeFromArch';
import { dropUnsent } from '../../services/registration/sendOutcome';
import { isUntouched, makeExemptionActions } from './registration/exemptionActions';
import {
  initialRegistrationState,
  type RegPick,
  type RegistrationSlice,
} from './registration/registrationTypes';

export type { RegistrationSlice } from './registration/registrationTypes';

const PICKS_KEY = 'registration_picks';
const DAY_MS = 24 * 60 * 60_000;

/**
 * Subject registration (Registrace předmětů), design doc 2026-12-09. One read
 * of registrace.pl a day (Claude's call 4), a fresh one when Registrace opens,
 * the plan POST only while Přidat is open, and the sender armed whenever a pick
 * is waiting (registrationSender.ts).
 */
export const createRegistrationSlice: AppSlice<RegistrationSlice> = (set, get) => {
  const patch: RegistrationSlice['patchRegistration'] = (p) =>
    set((s) => ({ registration: { ...s.registration, ...p } }));

  const persistPicks = (picks: RegPick[]) => {
    IndexedDBService.set('meta', PICKS_KEY, picks).catch((e) =>
      logError('Registration.persistPicks', e)
    );
  };

  const host: SenderHost = {
    state: () => get().registration,
    io: () => get().registrationIo,
    patch,
    reload: () => get().loadRegistration({ force: true }),
    persistPicks,
    onSend: ({ late }) => {
      void trackFeatureSignal('registration_send');
      if (late) void trackFeatureSignal('registration_send_late');
    },
    onOutcome: (signals) => signals.forEach((s) => void trackFeatureSignal(s)),
  };
  const arm = () => armRegistrationSender(host);

  const ctx = () => {
    const r = get().registration;
    return { studium: r.studium ?? '', predaneObdobi: r.page?.predaneObdobi ?? '' };
  };

  const loadPicks = async () => {
    if (get().registration.picksLoaded) return;
    const stored = await IndexedDBService.get('meta', PICKS_KEY).catch(() => null);
    patch({ picks: Array.isArray(stored) ? (stored as RegPick[]) : [], picksLoaded: true });
  };

  let inflight: Promise<void> | null = null;
  const readPage = makeReadPage(get, patch, persistPicks);

  return {
    registration: initialRegistrationState,
    registrationIo: defaultRegistrationIo,
    patchRegistration: patch,
    ...makeExemptionActions(get, patch),

    loadRegistration: async (opts) => {
      await loadPicks();
      const r = get().registration;
      if (!opts?.force && r.page && r.fetchedAt && Date.now() - r.fetchedAt < DAY_MS) return arm();
      // One read at a time; a caller that comes in meanwhile waits for it, so
      // the plan POST after it carries IS's studium and predane_obdobi.
      if (inflight) return inflight;
      inflight = readPage().finally(() => {
        inflight = null;
        arm();
      });
      return inflight;
    },

    openRegistration: () => {
      get().pushSheet({ kind: 'registration' });
      if (isUntouched(get().registration.exemption)) patch({ exemption: null });
      // Sport's "Bez kreditu" decides whether the 8d warning shows.
      void get().loadSportCreditOptOut();
      // Decision 5: a send that did not get in, or one missed while reIS was
      // closed, goes out as soon as Registrace is opened.
      const send = get().registration.send;
      if (send.phase !== 'sending' && send.unsent.length > 0)
        patch({ send: { ...get().registration.send, phase: 'idle', unsent: [] } });
      // Plan POST only while Registrace/Přidat is open (call 4), after the read (predane_obdobi).
      void get()
        .loadRegistration({ force: true })
        .then(() => {
          if (!get().registration.plan) void get().loadRegistrationPlan();
        });
    },

    openRegistrationAdd: (group) => {
      get().pushSheet(
        group === undefined ? { kind: 'registrationAdd' } : { kind: 'registrationAdd', group }
      );
      // Its search field opens empty, so the hits of an earlier visit go too.
      patch({ searchQuery: '', searchResults: null, searchLoading: false });
      void get().loadSportCreditOptOut();
      if (!get().registration.plan) void get().loadRegistrationPlan();
    },

    loadRegistrationPlan: async () => {
      if (get().registration.planLoading) return;
      patch({ planLoading: true });
      try {
        const { plan, page } = await get().registrationIo.loadPlan(ctx());
        const prev = get().registration.page;
        patch({
          plan,
          planLoading: false,
          ...(page.arch
            ? {
                page: {
                  ...page,
                  windows: page.windows.length ? page.windows : (prev?.windows ?? []),
                },
              }
            : {}),
        });
      } catch (e) {
        logError('Registration.loadPlan', e);
        patch({ planLoading: false });
      }
    },

    searchRegistrationSubjects: async (text) => {
      const query = text.trim();
      // Under two letters is no query: the hits go, and a late answer for an
      // earlier one no longer matches searchQuery, so it is dropped.
      if (query.length < 2)
        return patch({ searchQuery: '', searchResults: null, searchLoading: false });
      patch({ searchQuery: query });
      patch({ searchLoading: true });
      try {
        const { results } = await get().registrationIo.search(ctx(), query);
        if (get().registration.searchQuery === query)
          patch({ searchResults: results, searchLoading: false });
      } catch (e) {
        logError('Registration.search', e);
        if (get().registration.searchQuery === query)
          patch({ searchLoading: false, searchResults: [] });
      }
    },

    addRegistrationPick: (subject, opts) => {
      const r = get().registration;
      // Its wait starts now, on IS's clock: a pick added after its window opened is not late.
      // The window the pick waits for: its faculty's, else the first IS lists.
      const windows = r.page?.windows ?? [];
      const period = (windows.find((w) => w.faculty === subject.faculty) ?? windows[0])?.period;
      const own = {
        ...(r.studium ? { studium: r.studium } : {}),
        ...(period ? { period } : {}),
        waitingSince: Date.now() + r.clockOffset,
      };
      const companion = opts?.companion;
      const withCompanion =
        companion && !r.picks.some((p) => p.code === companion.code)
          ? [{ ...companion, openAt: null, after: subject.code, ...own }]
          : [];
      // A lead already waiting keeps its place and time; its companion goes behind it.
      const at = r.picks.findIndex((p) => p.code === subject.code);
      if (at >= 0 && !withCompanion.length) return;
      const lead = at >= 0 ? [] : [{ ...subject, openAt: null, ...own }];
      const cut = at >= 0 ? at + 1 : r.picks.length;
      const picks = [...r.picks.slice(0, cut), ...lead, ...withCompanion, ...r.picks.slice(cut)];
      const codes = [...lead, ...withCompanion].map((c) => c.code);
      patch({
        picks,
        refused: r.refused.filter((x) => !codes.includes(x.code)),
        send: codes.reduce(dropUnsent, r.send),
      });
      persistPicks(picks);
      arm();
    },

    removeRegistrationPick: (code) => {
      const r = get().registration;
      // A companion never stays without its lead.
      const companions = r.picks.filter((p) => p.after === code);
      const gone = [code, ...companions.map((p) => p.code)];
      const picks = r.picks.filter((p) => !gone.includes(p.code));
      patch({ picks, send: gone.reduce(dropUnsent, r.send) });
      persistPicks(picks);
      // A sport's credit left with it: the next picked sport takes it over before any send.
      if (companions.length) get().reattachSportCredit(companions);
      arm();
    },

    dismissRegistrationRefused: (code) =>
      patch({ refused: get().registration.refused.filter((x) => x.code !== code) }),

    removeFromRegistrationArch: makeRemoveFromArch(get, patch, ctx),

    retryRegistrationSend: () => {
      patch({ send: { ...get().registration.send, phase: 'idle', unsent: [] } });
      arm();
    },
  };
};
