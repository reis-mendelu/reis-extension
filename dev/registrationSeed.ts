import pageHtml from '../src/api/registration/__fixtures__/page.html?raw';
import planHtml from '../src/api/registration/__fixtures__/plan.html?raw';
import searchHtml from '../src/api/registration/__fixtures__/search.html?raw';
import addHtml from '../src/api/registration/__fixtures__/add-mixed.html?raw';
import { parseRegistrationPage } from '../src/api/registration/parsePage';
import { parsePlanGroups } from '../src/api/registration/parsePlan';
import { parseSearchResults } from '../src/api/registration/parseSearch';
import type { RegWindow, RegistrationPage } from '../src/api/registration/types';
import type { RegPick, RegistrationIo } from '../src/store/slices/registration/registrationTypes';
import { useAppStore } from '../src/store/useAppStore';
import { isHarnessEnabled } from '../src/utils/harnessEnabled';
import { exemptionIo, exemptionPageNow, seedExemption } from './registrationExemptionSeed';
import { SHAPES, shapeStudyPlan } from './registrationShapes';
import { seedPrereq } from './registrationPrereqSeed';
import { zameraniPlan } from './registrationZameraniShape';
import { seedZamerani } from './registrationZameraniSeed';

/**
 * Registrace předmětů on the dev webapp, with no IS at all. The harness always
 * answers registration from the anonymised fixtures (so a dev run can never
 * send anything to the real IS), and `?registration=` seeds one state:
 * - `before`: PEF opens in two hours, nothing picked;
 * - `wait`: PEF opens in two hours, two subjects waiting, Hotovo pressed (Čekání, P2a);
 * - `waiting`: PEF opens in ten minutes, two subjects waiting (the last 15 minutes, P2b);
 * - `result`: open, the send done, one subject refused;
 * - `unsent`: open, the send ran out of time;
 * - `signedout`: as `waiting`, but the IS login has expired;
 * - `phoneclock`: as `waiting`, but IS sent no Date header (the phone's clock);
 * - `zadost`, `zadost-sheet`, `zadost-states`: the žádost o výjimku
 *   (registrationExemptionSeed.ts);
 * - `prereq`: a row waiting on a prerequisite taken now, and one red
 *   (registrationPrereqSeed.ts).
 * - `credits`, `stacked`, `specializace`, `rule`: Přidat open on one requirement
 *   shape of mockup rows 5–7 (dev/registrationShapes.ts).
 * - `zamerani`, `zamerani-group`, `zamerani-search`: the zaměření semester of
 *   mockup P1a–P1c (dev/registrationZameraniSeed.ts);
 * - `noplan`: IS's plan cannot be read (P1e).
 */
const MIN = 60_000;
const pad = (n: number) => String(n).padStart(2, '0');
const isTime = (ms: number) => {
  const d = new Date(ms);
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const base = parseRegistrationPage(pageHtml);
let plan = parsePlanGroups(planHtml);

function withWindows(page: RegistrationPage, startMs: number): RegistrationPage {
  const open = startMs <= Date.now();
  const windows: RegWindow[] = base.windows.map((w) => ({
    ...w,
    start: isTime(startMs),
    end: isTime(startMs + 7 * 24 * 60 * MIN),
    open,
  }));
  return { ...page, windows, predaneObdobi: page.predaneObdobi || '829' };
}

let opensAt = Date.now() + 120 * MIN;
/** `unsent` holds the send open, so the seeded state is the one on screen. */
let hangAdds = false;
/** `phoneclock`: answer without a Date header, as a transport that drops it would. */
let noDate = false;
let signedOut = false;
let noPlan = false;
/** The žádost states read the arch with PLA over its limit. */
let archPage: () => RegistrationPage = () => base;
const timed = <T>(value: T) => ({
  value,
  serverDate: noDate ? null : Date.now(),
  midpoint: Date.now(),
});

const fixtureIo: RegistrationIo = {
  studium: async () => '000000',
  loadPage: async () => {
    // As the transport does for a page without logout.pl.
    if (signedOut) throw Object.assign(new Error('signed out'), { sessionExpired: true });
    return timed(withWindows(archPage(), opensAt));
  },
  loadPlan: async () => {
    if (noPlan) throw new Error('plan unreadable');
    return { plan, page: withWindows(archPage(), opensAt) };
  },
  search: async () => ({
    results: parseSearchResults(searchHtml),
    page: withWindows(archPage(), opensAt),
  }),
  add: async () => {
    if (hangAdds) await new Promise(() => {});
    return withWindows(parseRegistrationPage(addHtml), opensAt);
  },
  remove: async () => withWindows(base, opensAt),
  ...exemptionIo,
};

function pick(code: string): RegPick | null {
  for (const g of plan?.groups ?? []) {
    const s = g.subjects.find((x) => x.code === code);
    if (s) return { ...s, openAt: null };
  }
  return null;
}

async function seedShape(mode: string): Promise<void> {
  const s = useAppStore.getState();
  plan = SHAPES[mode]!;
  // The shape needs the study plan to replace: wait for the boot to load it.
  for (let i = 0; i < 100 && !useAppStore.getState().studyPlanDual; i++) {
    await new Promise((r) => setTimeout(r, 100));
  }
  const dual = useAppStore.getState().studyPlanDual;
  if (dual) {
    useAppStore.setState({
      studyPlanDual: { cz: shapeStudyPlan(mode, dual.cz), en: shapeStudyPlan(mode, dual.en) },
    });
  }
  const first = plan.groups.find((g) => g.kind !== 'required')?.subjects[0];
  s.patchRegistration({
    picks: mode === 'credits' && first ? [{ ...first, openAt: null }] : [],
    picksLoaded: true,
  });
  s.openRegistration();
  await new Promise((r) => setTimeout(r, 800));
  s.openRegistrationAdd();
}

async function seed(mode: string): Promise<void> {
  if (SHAPES[mode]) return seedShape(mode);
  if (mode.startsWith('zamerani')) {
    plan = zameraniPlan;
    return seedZamerani(mode);
  }
  noPlan = mode === 'noplan';
  const s = useAppStore.getState();
  const electives = (plan?.groups ?? []).flatMap((g) => (g.kind === 'required' ? [] : g.subjects));
  const two = electives
    .slice(0, 2)
    .map((x) => pick(x.code))
    .filter((x): x is RegPick => !!x);
  if (mode === 'before') opensAt = Date.now() + 120 * MIN;
  const waits =
    mode === 'wait' || mode === 'waiting' || mode === 'signedout' || mode === 'phoneclock';
  if (waits) opensAt = Date.now() + (mode === 'wait' ? 132 : 10) * MIN;
  noDate = mode === 'phoneclock';
  if (mode === 'result' || mode === 'unsent') opensAt = Date.now() - 3 * MIN;
  hangAdds = mode === 'unsent';
  const exemption = mode.startsWith('zadost');
  archPage = exemption ? () => exemptionPageNow(mode) : () => base;
  if (exemption) opensAt = Date.now() - 3 * MIN;
  s.patchRegistration({
    picks: waits || mode === 'unsent' || mode === 'noplan' ? two : [],
    picksLoaded: true,
    choice: mode === 'wait' ? 'done' : null,
  });
  s.openRegistration();
  await new Promise((r) => setTimeout(r, 800));
  // Expire the login after the first read, so the windows are on screen.
  if (mode === 'signedout') {
    signedOut = true;
    await s.loadRegistration({ force: true });
  }
  if (exemption) await seedExemption(mode);
  if (mode === 'prereq') seedPrereq();
  if (mode === 'result') {
    const page = withWindows(parseRegistrationPage(addHtml), opensAt);
    s.patchRegistration({
      page: { ...page, messages: [] },
      added: ['Webová grafika a design'],
      refused: [
        {
          code: 'EBC-ALG',
          name: 'Algoritmizace',
          reason: 'Předmět nelze zapsat, nesplněné prerekvizity.',
        },
      ],
    });
  }
  if (mode === 'unsent') {
    s.patchRegistration({
      send: {
        phase: 'unsent',
        attempt: 13,
        startedAt: null,
        codes: [],
        unsent: two.map((x) => x.code),
      },
    });
  }
}

if (isHarnessEnabled(import.meta.env)) {
  useAppStore.setState({ registrationIo: fixtureIo });
  const mode = new URLSearchParams(window.location.search).get('registration');
  if (mode) {
    // After the boot settles, so the seeded state is not overwritten by it.
    setTimeout(() => void seed(mode), 1500);
  }
}
