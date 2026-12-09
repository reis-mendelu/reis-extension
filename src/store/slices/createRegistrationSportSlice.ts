import type { AppSlice } from '../types';
import type { RegSubject } from '../../api/registration/types';
import type { RegPick } from './registration/registrationTypes';
import { IndexedDBService } from '../../services/storage';
import { logError } from '../../utils/reportError';
import { creditPlan, sportCreditLabel } from '../../services/registration/sportRules';
import { csaCreditCode, csaSportByCode } from '../../data/csaSports';
import { optOutKey, sportSemesterOf } from '../../services/registration/sportSemester';

const OPT_OUT_KEY = 'registration_sport_credit_optout';

export interface RegistrationSportState {
  /** Study-and-semester keys where the student chose "Bez kreditu". */
  optOut: string[];
  optOutLoaded: boolean;
  /** The code being looked up in IS, for the button's busy state. */
  resolving: string | null;
  /** A code IS did not find just now. */
  notFound: string | null;
}

export interface RegistrationSportSlice {
  registrationSport: RegistrationSportState;
  openRegistrationSport: () => void;
  openRegistrationSportDetail: (code: string) => void;
  /** Picks a sport, found in IS by its code, with the credit when it brings one. */
  addSportPick: (code: string) => Promise<void>;
  removeSportPick: (code: string) => void;
  /** Adds the semester's credit: with a picked sport, or for one in the arch (8d). */
  addSportCredit: () => Promise<void>;
  setSportCreditOptOut: (on: boolean) => Promise<void>;
  /** Reads "Bez kreditu" from storage once; Registrace and Přidat call it on open. */
  loadSportCreditOptOut: () => Promise<void>;
  /** After a credit left with its sport (`gone`): the next picked sport takes it over. */
  reattachSportCredit: (gone: RegPick[]) => void;
}

const norm = (code: string) => code.normalize('NFC').trim();
const carriesCredit = (code: string) => csaSportByCode(code)?.carriesCredit === true;

/**
 * Sport in Přidat (design decisions 21–23). The list is reIS's own table
 * (data/csaSports.ts); a pick is looked up in IS by its code at the moment it
 * is picked, since IS's subject ids change every period. The credit rides with
 * the first sport (sportRules.ts) and is a waiting pick of its own.
 */
export const createRegistrationSportSlice: AppSlice<RegistrationSportSlice> = (set, get) => {
  // As in Registrace: a pick in the running send stays until IS answers.
  const inSend = (code: string) => {
    const send = get().registration.send;
    return send.phase === 'sending' && send.codes.includes(code);
  };
  const patch = (p: Partial<RegistrationSportState>) =>
    set((s) => ({ registrationSport: { ...s.registrationSport, ...p } }));

  // One read for every caller, so none acts on an opt-out not loaded yet.
  let loading: Promise<void> | null = null;
  const loadOptOut = () => {
    loading ??= IndexedDBService.get('meta', OPT_OUT_KEY).then(
      (stored) => {
        if (get().registrationSport.optOutLoaded) return;
        patch({
          optOut: Array.isArray(stored) ? stored.filter((x) => typeof x === 'string') : [],
          optOutLoaded: true,
        });
      },
      (e) => {
        // Unknown, not empty: no credit is added on its own until a read succeeds.
        logError('RegistrationSport.loadOptOut', e);
        loading = null;
      }
    );
    return loading;
  };

  /** IS's own row for a code, from registration search; null when IS has none now. */
  const resolve = async (code: string): Promise<RegSubject | null> => {
    const r = get().registration;
    const ctx = { studium: r.studium ?? '', predaneObdobi: r.page?.predaneObdobi ?? '' };
    const { results } = await get().registrationIo.search(ctx, code);
    const exact = results.filter((x) => norm(x.code) === norm(code));
    return exact.find((x) => x.faculty === 'CSA') ?? exact[0] ?? null;
  };

  /** IS's row for a code, with the busy state and "not found" for the screen. */
  const lookUp = async (code: string): Promise<RegSubject | null> => {
    patch({ resolving: code, notFound: null });
    try {
      const found = await resolve(code);
      patch({ resolving: null, notFound: found ? null : code });
      return found;
    } catch (e) {
      logError('RegistrationSport.resolve', e);
      patch({ resolving: null, notFound: code });
      return null;
    }
  };

  /**
   * The credit as its sport's companion (v1's companion picks): sent right
   * after the sport got in, never alone, gone with the sport. With the sport
   * already in the arch (8d) it is a plain pick, safe to send at once.
   */
  const addSportCredit: RegistrationSportSlice['addSportCredit'] = async () => {
    await loadOptOut();
    const plan = creditPlan(sportSemesterOf(get()));
    if (!get().registrationSport.optOutLoaded) return;
    // A sport in the running send gets its credit once IS has answered.
    if (!plan.credit || plan.present || !plan.carrier || inSend(plan.carrier)) return;
    const credit = await lookUp(plan.credit);
    if (!credit) return;
    // The student may have chosen "Bez kreditu", or the sport gone, meanwhile.
    const now = creditPlan(sportSemesterOf(get()));
    if (!now.carrier || now.present || now.credit !== plan.credit || inSend(now.carrier)) return;
    const lead = get().registration.picks.find((p) => p.code === now.carrier);
    if (lead) {
      // The sport stays where it is; the credit waits right behind it.
      get().addRegistrationPick(lead, { companion: credit });
    } else if (sportSemesterOf(get()).arch.includes(now.carrier)) {
      get().addRegistrationPick(credit);
    }
  };

  return {
    registrationSport: { optOut: [], optOutLoaded: false, resolving: null, notFound: null },

    openRegistrationSport: () => {
      get().pushSheet({ kind: 'registrationSport' });
      void loadOptOut();
    },

    openRegistrationSportDetail: (code) => {
      get().pushSheet({ kind: 'registrationSportDetail', code });
    },

    addSportPick: async (code) => {
      await loadOptOut();
      // The label is read before the pick: "1 kredit" is what the student tapped.
      const before = sportSemesterOf(get());
      const brings =
        get().registrationSport.optOutLoaded && sportCreditLabel(code, before) === 'credit';
      const sport = await lookUp(code);
      if (!sport) return;
      // The credit is found first, so the sport and its credit land together.
      const creditCode = brings ? creditPlan(before).credit : null;
      const credit = creditCode ? await lookUp(creditCode) : null;
      get().addRegistrationPick(sport, credit ? { companion: credit } : undefined);
    },

    // v1's removal takes the credit with its sport and calls reattachSportCredit.
    removeSportPick: (code) => {
      if (!inSend(code)) get().removeRegistrationPick(code);
    },

    // The credit IS already found goes on at once, before v1 arms its sender.
    reattachSportCredit: (gone) => {
      const credit = gone.find((p) => csaCreditCode(p.code));
      const s = sportSemesterOf(get());
      const carrier = s.picks.find(carriesCredit);
      if (!credit || !carrier || s.creditOptOut || creditPlan(s).present || inSend(carrier)) return;
      const lead = get().registration.picks.find((p) => p.code === carrier);
      if (lead) get().addRegistrationPick(lead, { companion: credit });
    },

    addSportCredit,

    loadSportCreditOptOut: loadOptOut,

    setSportCreditOptOut: async (on) => {
      await loadOptOut();
      const waiting = creditPlan({ ...sportSemesterOf(get()), creditOptOut: false });
      if (on && waiting.present === 'pick' && waiting.credit && inSend(waiting.credit)) return;
      const key = optOutKey(get());
      const rest = get().registrationSport.optOut.filter((k) => k !== key);
      const optOut = on ? [...rest, key] : rest;
      // The student's own choice: known from here on, even after a failed read.
      patch({ optOut, optOutLoaded: true });
      IndexedDBService.set('meta', OPT_OUT_KEY, optOut).catch((e) =>
        logError('RegistrationSport.persistOptOut', e)
      );
      if (on) {
        if (waiting.present === 'pick' && waiting.credit)
          get().removeRegistrationPick(waiting.credit);
      } else if (creditPlan(sportSemesterOf(get())).carrier) {
        await addSportCredit();
      }
    },
  };
};
