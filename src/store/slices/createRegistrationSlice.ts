import type { AppSlice } from '../types';
import { IndexedDBService } from '../../services/storage';
import { logError } from '../../utils/reportError';
import { trackFeatureSignal } from '../../api/featureUsage';
import {
  armRegistrationSender,
  type SenderHost,
} from '../../services/registration/registrationSender';
import { defaultRegistrationIo } from './registration/defaultRegistrationIo';
import {
  initialRegistrationState,
  type RegPick,
  type RegistrationSlice,
} from './registration/registrationTypes';

export type { RegistrationSlice } from './registration/registrationTypes';

const PICKS_KEY = 'registration_picks';
const DAY_MS = 24 * 60 * 60_000;
/** The Date header has 1 s resolution: below this the phone's clock is the better one. */
const CLOCK_TRUST_MS = 1_500;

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
    onSend: () => void trackFeatureSignal('registration_send'),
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

  return {
    registration: initialRegistrationState,
    registrationIo: defaultRegistrationIo,
    patchRegistration: patch,

    loadRegistration: async (opts) => {
      await loadPicks();
      const r = get().registration;
      if (!opts?.force && r.page && r.fetchedAt && Date.now() - r.fetchedAt < DAY_MS) return arm();
      if (r.loading) return;
      patch({ loading: true, error: false });
      try {
        const io = get().registrationIo;
        const studium = r.studium ?? (await io.studium());
        if (!studium) throw new Error('no studium');
        const res = await io.loadPage(studium);
        // The Date header is floored to the second: +500 ms is its expected middle.
        const offset = res.serverDate !== null ? res.serverDate + 500 - res.midpoint : 0;
        const keep = get().registration.page?.predaneObdobi ?? '';
        patch({
          page: { ...res.value, predaneObdobi: res.value.predaneObdobi || keep },
          fetchedAt: Date.now(),
          loading: false,
          studium,
          clockOffset: Math.abs(offset) > CLOCK_TRUST_MS ? offset : 0,
        });
      } catch (e) {
        logError('Registration.load', e);
        patch({ loading: false, error: true });
      }
      arm();
    },

    openRegistration: () => {
      get().pushSheet({ kind: 'registration' });
      // Decision 5: a send that did not get in, or one missed while reIS was
      // closed, goes out as soon as Registrace is opened.
      const send = get().registration.send;
      if (send.phase !== 'sending' && send.unsent.length > 0)
        patch({ send: { ...get().registration.send, phase: 'idle', unsent: [] } });
      // The plan POST only while Registrace or Přidat is open (Claude's call 4),
      // after the fresh read so it carries IS's predane_obdobi.
      void get()
        .loadRegistration({ force: true })
        .then(() => {
          if (!get().registration.plan) void get().loadRegistrationPlan();
        });
    },

    openRegistrationAdd: () => {
      get().pushSheet({ kind: 'registrationAdd' });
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
      patch({ searchQuery: query });
      if (query.length < 2) return patch({ searchResults: null });
      patch({ searchLoading: true });
      try {
        const { results } = await get().registrationIo.search(ctx(), query);
        if (get().registration.searchQuery === query)
          patch({ searchResults: results, searchLoading: false });
      } catch (e) {
        logError('Registration.search', e);
        patch({ searchLoading: false, searchResults: [] });
      }
    },

    addRegistrationPick: (subject) => {
      const r = get().registration;
      if (r.picks.some((p) => p.code === subject.code)) return;
      const picks = [...r.picks, { ...subject, openAt: null }];
      patch({ picks, refused: r.refused.filter((x) => x.code !== subject.code) });
      persistPicks(picks);
      arm();
    },

    removeRegistrationPick: (code) => {
      const picks = get().registration.picks.filter((p) => p.code !== code);
      patch({ picks });
      persistPicks(picks);
      arm();
    },

    dismissRegistrationRefused: (code) =>
      patch({ refused: get().registration.refused.filter((x) => x.code !== code) }),

    removeFromRegistrationArch: async (rowId) => {
      patch({ removing: rowId });
      try {
        const page = await get().registrationIo.remove(ctx(), [rowId]);
        const removed = page.arch !== null && !page.arch.some((r) => r.rowId === rowId);
        const prev = get().registration.page;
        patch({
          removing: null,
          ...(page.arch
            ? {
                page: {
                  ...page,
                  windows: page.windows.length ? page.windows : (prev?.windows ?? []),
                },
              }
            : {}),
        });
        return removed;
      } catch (e) {
        logError('Registration.removeFromArch', e);
        patch({ removing: null });
        return false;
      }
    },

    retryRegistrationSend: () => {
      patch({ send: { ...get().registration.send, phase: 'idle', unsent: [] } });
      arm();
    },
  };
};
