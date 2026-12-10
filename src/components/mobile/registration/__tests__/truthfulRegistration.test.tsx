import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, renderHook, screen, within } from '@testing-library/react';
import { useAppStore } from '../../../../store/useAppStore';
import { initialRegistrationState } from '../../../../store/slices/registration/registrationTypes';
import { useRegistrationView } from '../useRegistrationView';
import { GroupBody } from '../GroupBody';
import { SubjectList } from '../SubjectList';
import { RegistrationSubjectRow } from '../RegistrationSubjectRow';
import { SportRulesCard } from '../sport/SportRulesCard';
import { SportCreditWarning } from '../sport/SportCreditWarning';
import { useSportView } from '../sport/useSportView';
import {
  liveArch,
  liveStudyPlan,
  registracePlan,
} from '../../../../services/registration/__tests__/liveShape';

vi.mock('../../../../services/storage', () => ({
  IndexedDBService: { get: vi.fn(async () => null), set: vi.fn(async () => undefined) },
}));

const NOW = Date.UTC(2026, 11, 10, 12, 0);
const WINDOW = {
  workplace: 'Provozně ekonomická fakulta',
  faculty: 'PEF',
  period: 'LS 2026/2027',
  start: '09.12.2026 02:45',
  end: '06.02.2027 23:59',
  open: true,
};

function seed(arch = liveArch) {
  const plan = liveStudyPlan();
  useAppStore.setState({
    language: 'cz',
    now: NOW,
    userProgramme: 'B-OI',
    zameraniPicks: [],
    studyPlanDual: { cz: plan, en: plan },
    registrationSport: { optOut: [], optOutLoaded: true, resolving: null, notFound: null },
    registration: {
      ...initialRegistrationState,
      studium: '100001',
      plan: registracePlan,
      page: { windows: [WINDOW], arch, messages: [], predaneObdobi: '' },
    },
  } as never);
}
const picks = () => useAppStore.getState().registration.picks.map((p) => p.code);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  seed();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('bug 2: the requirement follows IS, not how many zaměření the student has', () => {
  it('with no zaměření chosen, nothing is missing when IS says the group is filled', () => {
    const { result } = renderHook(() => useRegistrationView());
    expect(result.current.missing).toEqual([]);
    expect(result.current.needs?.some((n) => (n.unit as string) === 'zamerani')).toBe(false);
  });
});

describe('bug 1: a tap never adds a subject', () => {
  function Zamerani() {
    const view = useRegistrationView();
    return view.zameraniGroup === null ? null : (
      <GroupBody target={view.zameraniGroup} view={view} />
    );
  }

  it('tapping a zaměření card selects it and adds nothing', () => {
    render(<Zamerani />);
    const card = screen
      .getAllByTestId('registration-zamerani-card')
      .find((c) => c.textContent?.includes('mobilních'))!;
    fireEvent.click(within(card).getAllByRole('button')[0]!);
    expect(picks()).toEqual([]);
  });

  it('tapping a subject’s row (its name) adds nothing; only Přidat does', () => {
    render(<Zamerani />);
    const card = screen
      .getAllByTestId('registration-zamerani-card')
      .find((c) => c.textContent?.includes('mobilních'))!;
    fireEvent.click(within(card).getByText('Vývoj aplikací pro Android 1'));
    expect(picks()).toEqual([]);
    const row = within(card)
      .getAllByTestId('registration-subject')
      .find((r) => r.textContent?.includes('Android 1'))!;
    fireEvent.click(within(row).getByRole('button', { name: 'Přidat' }));
    expect(picks()).toEqual(['EBC-VA1']);
  });
});

describe('bug 4: removal always works and says Odebrat', () => {
  it('V pořadí: every subject IS lets go of has Odebrat, a povinný one too', () => {
    const onRemove = vi.fn();
    render(
      <SubjectList title="Tvé předměty" rows={liveArch} onRemove={onRemove} groupOf={() => null} />
    );
    const fjp = screen
      .getAllByTestId('registration-arch-row')
      .find((r) => r.textContent?.includes('Formální jazyky'))!;
    fireEvent.click(within(fjp).getByRole('button', { name: 'Odebrat' }));
    expect(onRemove).toHaveBeenCalledWith(expect.objectContaining({ code: 'EBC-FJP' }));
  });

  it('a row IS gives no remove box says so instead of a dead button', () => {
    const fixed = liveArch.map((a) => (a.code === 'EBC-ST' ? { ...a, rowId: null } : a));
    render(<SubjectList title="" rows={fixed} onRemove={vi.fn()} groupOf={() => null} />);
    const st = screen
      .getAllByTestId('registration-arch-row')
      .find((r) => r.textContent?.includes('Statistika'))!;
    expect(within(st).queryByRole('button', { name: 'Odebrat' })).toBeNull();
    expect(st.textContent).toContain('IS ho odebrat nedovolí');
  });

  it('a subject in IS, in a group: Odebrat opens the confirm', () => {
    const wgd = registracePlan.groups.flatMap((g) => g.subjects).find((s) => s.code === 'EBC-WGD')!;
    render(<RegistrationSubjectRow subject={wgd} />);
    fireEvent.click(screen.getByRole('button', { name: 'Odebrat' }));
    expect(screen.getByTestId('registration-remove-confirm')).toBeTruthy();
  });

  it('a waiting pick says Odebrat and removes it', () => {
    const va1 = registracePlan.groups.flatMap((g) => g.subjects).find((s) => s.code === 'EBC-VA1')!;
    useAppStore.getState().addRegistrationPick(va1);
    render(<RegistrationSubjectRow subject={va1} />);
    fireEvent.click(screen.getByRole('button', { name: 'Odebrat' }));
    expect(picks()).toEqual([]);
  });
});

describe('bug 3: no credit message for a student who has both credits', () => {
  function Sport() {
    const view = useSportView();
    return (
      <>
        <SportCreditWarning />
        <SportRulesCard view={view} />
      </>
    );
  }

  it('KRED and KRED2 passed, a sport in IS without credit: no "add a credit", no promise', () => {
    render(<Sport />);
    expect(screen.queryByTestId('sport-credit-warning')).toBeNull();
    expect(screen.queryByText(/dostaneš 1 kredit/)).toBeNull();
    expect(screen.queryByText('Přidat kredit')).toBeNull();
  });

  it('both credits passed and no sport picked yet: the rules promise no credit', () => {
    seed(liveArch.filter((a) => a.code !== 'LEZ'));
    render(<Sport />);
    expect(screen.queryByText(/dostaneš 1 kredit/)).toBeNull();
  });

  it('with no Studijní plán reIS cannot tell, so it promises no credit either', () => {
    useAppStore.setState({ studyPlanDual: null } as never);
    render(<Sport />);
    expect(screen.queryByText(/dostaneš 1 kredit/)).toBeNull();
  });
});
