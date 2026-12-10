import type { UnfinishedSubject } from './parseUnfinished';
import type { ExemptionState } from './exemption';

/** One faculty's registration window, from registrace.pl's two window tables. */
export interface RegWindow {
  /** IS's own name of the workplace ("Provozně ekonomická fakulta"). */
  workplace: string;
  /** The catalogue abbreviation subjects carry (PEF, CSA), or null when unknown. */
  faculty: string | null;
  period: string;
  /** IS's local time, "DD.MM.YYYY HH:MM". */
  start: string;
  end: string;
  /** From the "Nyní je možné…" table (true) or "Termíny budoucích akcí" (false). */
  open: boolean;
}

/** A row of the arch ("Zaregistrované"). */
export interface ArchRow {
  code: string;
  name: string;
  subjectId: string;
  faculty: string;
  /** IS put it there itself (Pov. = povinný); no remove box. */
  required: boolean;
  credits: number;
  insertedAt: string;
  /** null = ∞, no limit. */
  limit: number | null;
  /** The student's place in the queue ("82/104" → 82). */
  rank: number | null;
  /** The `_mazane_predmety` value; null where IS offers no removal. */
  rowId: string | null;
  /** The Stav icon: true Splněn, false Nesplněn (red), null anything else. */
  met: boolean | null;
  /** IS's reasons for a red row ("Překročen limit přihlášených."). */
  reasons: string[];
  /** The Žádost cell: a žádost o výjimku IS offers, or one already sent. */
  exemption: ExemptionState | null;
}

export interface RegistrationPage {
  windows: RegWindow[];
  /** null = no arch table: signed out, or not the Czech page. */
  arch: ArchRow[] | null;
  /** The red lines above the arch, "KÓD název: důvod". */
  messages: string[];
  /** The hidden predane_obdobi IS hands back (empty on a bare GET). */
  predaneObdobi: string;
  /** IS's Neukončené předměty, read on the GET only (parseUnfinished.ts). */
  unfinished?: UnfinishedSubject[];
}

/** A subject that can be added: from the plan or from a search. */
export interface RegSubject {
  subjectId: string;
  /** What IS posts in `_predm_pridat`: "<id>:5" from the plan, the bare id from search. */
  addValue: string;
  code: string;
  name: string;
  faculty: string | null;
  credits: number;
  /** IS's Jaz. cell ("cz", "eng"), verbatim. In the plan and the search. */
  language?: string | null;
  /** IS's Místo výuky cell ("Brno"), verbatim. In the plan only: search has no such column. */
  place?: string | null;
}

export interface PlanGroup {
  /** IS's heading line, "Skupina předmětů povinně volitelných (min. 2 př.)". */
  title: string;
  kind: 'required' | 'elective' | 'optional';
  minCount?: number;
  minCredits?: number;
  /** "… za celé studium": due by the end of the study, not this semester. */
  wholePlan: boolean;
  /** From a sub-plan (a zaměření plan) rather than the student's main plan. */
  subPlan: boolean;
  subjects: RegSubject[];
  /** Rows without a checkbox ("Zaměření: …" placeholders of 0 kr.). */
  placeholderRows: number;
}

export interface PlanGroups {
  /** The semester being registered, from the group codes (…-PEF-PV4). */
  semester: number | null;
  groups: PlanGroup[];
  /** Sub-plans as IS titles them ("ZBOI Zaměření pro Otevřenou informatiku"), form left out. */
  subPlans: string[];
}

export type AddOutcome =
  | { kind: 'done' }
  /** IS: "…bude jej možné přidat od DD.MM.YYYY HH:MM." (at = that time), or silence. */
  | { kind: 'notYet'; at: string | null }
  | { kind: 'refused'; reason: string };

export type AddAnswer =
  { kind: 'answer'; outcomes: Record<string, AddOutcome> } | { kind: 'signedOut' };
