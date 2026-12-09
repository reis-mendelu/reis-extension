import pageHtml from '../src/api/registration/__fixtures__/page.html?raw';
import { parseRegistrationPage } from '../src/api/registration/parsePage';
import type { ArchRow, RegSubject } from '../src/api/registration/types';
import { csaCreditCode, csaSportByCode } from '../src/data/csaSports';
import type { StudyPlan, SubjectStatus } from '../src/types/studyPlan';
import type { MobileSheet } from '../src/store/types';
import { useAppStore } from '../src/store/useAppStore';
import { isHarnessEnabled } from '../src/utils/harnessEnabled';

/**
 * Sport in Registrace on the dev webapp, from made-up data (no IS). It answers
 * a registration search for a CSA code with a made-up row, and `?sport=` seeds
 * one state of mockup rows 8 and 9:
 * - `card`: Přidat with the Sport card, Plavání picked;
 * - `first` (8a): a 1st-year Bc. with no sport yet, nothing picked;
 * - `picked` (8b): Plavání picked, with KRED;
 * - `paid` (8c): three sports and KRED done, Volejbal picked with KRED2;
 * - `warning` (8d): Street dance in the arch without its credit;
 * - `detail` (9a): Plavání's detail, one sport done before.
 */
const CREDIT_NAMES = { KRED: 'Sport - kredit', KRED2: 'Sport - Kredit 2' } as const;

function csaSubject(code: string): RegSubject | null {
  const credit = csaCreditCode(code);
  const sport = csaSportByCode(code);
  if (!credit && !sport) return null;
  const id = String(170000 + [...code].reduce((n, c) => n + c.charCodeAt(0), 0));
  return {
    subjectId: id,
    addValue: id,
    code,
    name: credit ? CREDIT_NAMES[credit] : sport!.name,
    faculty: 'CSA',
    credits: credit ? 1 : 0,
  };
}

const done = (code: string): SubjectStatus => ({
  id: `p-${code}`,
  code,
  name: csaSubject(code)?.name ?? code,
  credits: csaCreditCode(code) ? 1 : 0,
  type: 'zak',
  isEnrolled: false,
  isFulfilled: true,
  enrollmentCount: 1,
  rawStatusText: 'SPLNĚNO',
});

function plan(history: string[]): StudyPlan {
  return {
    title: 'B-OI prez - ZS 2026/2027',
    isFulfilled: false,
    creditsAcquired: 30,
    creditsRequired: 180,
    blocks: [
      {
        title: 'Volitelné předměty za celé období daného studia',
        isWholePlanPool: true,
        groups: [
          {
            name: 'Skupina předmětů volitelných (min. 0 kr.)',
            statusDescription: 'SPLNĚNA',
            subjects: history.map(done),
          },
        ],
      },
    ],
  };
}

const archRow = (code: string, rank: number): ArchRow => ({
  code,
  name: csaSubject(code)!.name,
  subjectId: csaSubject(code)!.subjectId,
  faculty: 'CSA',
  required: false,
  credits: 0,
  insertedAt: '07.12.2026 00:00:41',
  limit: 25,
  rank,
  rowId: `r-${code}`,
});

const MODES: Record<
  string,
  { history: string[]; picks: string[]; arch: string[]; sheets: MobileSheet[] }
> = {
  card: { history: [], picks: ['PLA', 'KRED'], arch: [], sheets: [{ kind: 'registrationAdd' }] },
  first: {
    history: [],
    picks: [],
    arch: [],
    sheets: [{ kind: 'registrationAdd' }, { kind: 'registrationSport' }],
  },
  picked: {
    history: [],
    picks: ['PLA', 'KRED'],
    arch: [],
    sheets: [{ kind: 'registrationAdd' }, { kind: 'registrationSport' }],
  },
  paid: {
    history: ['BĚH', 'PLA', 'PIL', 'KRED'],
    picks: ['VOL1', 'KRED2'],
    arch: [],
    sheets: [{ kind: 'registrationAdd' }, { kind: 'registrationSport' }],
  },
  warning: { history: [], picks: [], arch: ['STRD'], sheets: [] },
  detail: {
    history: ['BĚH'],
    picks: ['PLA', 'KRED'],
    arch: [],
    sheets: [
      { kind: 'registrationAdd' },
      { kind: 'registrationSport' },
      { kind: 'registrationSportDetail', code: 'PLA' },
    ],
  },
};

async function seed(mode: string): Promise<void> {
  const m = MODES[mode];
  if (!m) return;
  const s = useAppStore.getState();
  await s.loadRegistrationPlan();
  const base = parseRegistrationPage(pageHtml);
  // The fixture's own sport (LEZ, no credit) gives way to the mode's arch.
  const arch = [
    ...(base.arch ?? []).filter((a) => a.faculty !== 'CSA'),
    ...m.arch.map((c, i) => archRow(c, 8 + i)),
  ];
  const p = plan(m.history);
  useAppStore.setState({ studyPlanDual: { cz: p, en: p }, userProgramme: 'B-OI' });
  s.patchRegistration({
    page: { ...(useAppStore.getState().registration.page ?? base), arch },
    // A credit waits behind the sport before it, as a real pick does.
    picks: m.picks.map((c, i) => ({
      ...csaSubject(c)!,
      openAt: null,
      ...(c.startsWith('KRED') && i > 0 ? { after: m.picks[i - 1] } : {}),
    })),
    picksLoaded: true,
  });
  useAppStore.setState({
    registrationSport: { optOut: [], optOutLoaded: true, resolving: null, notFound: null },
  });
  for (const sheet of [{ kind: 'registration' } as MobileSheet, ...m.sheets]) s.pushSheet(sheet);
  // The card and the 8d warning sit below the fold on a small phone.
  const focus = { card: 'registration-sport-card', warning: 'sport-credit-warning' }[
    mode as string
  ];
  if (focus)
    setTimeout(
      () => document.querySelector(`[data-testid="${focus}"]`)?.scrollIntoView({ block: 'center' }),
      800
    );
}

if (isHarnessEnabled(import.meta.env)) {
  const io = useAppStore.getState().registrationIo;
  useAppStore.setState({
    registrationIo: {
      ...io,
      search: async (ctx, text) => {
        const own = csaSubject(text.trim());
        if (!own) return io.search(ctx, text);
        return { results: [own], page: useAppStore.getState().registration.page! };
      },
    },
  });
  const mode = new URLSearchParams(window.location.search).get('sport');
  if (mode) setTimeout(() => void seed(mode), 2500);
}
