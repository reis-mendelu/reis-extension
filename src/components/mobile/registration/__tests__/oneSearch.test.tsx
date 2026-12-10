import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useAppStore } from '../../../../store/useAppStore';
import { initialRegistrationState } from '../../../../store/slices/registration/registrationTypes';
import { useRegistrationView } from '../useRegistrationView';
import { ChoosePhase } from '../ChoosePhase';
import { GroupBody } from '../GroupBody';
import {
  liveArch,
  liveStudyPlan,
  registracePlan,
} from '../../../../services/registration/__tests__/liveShape';

vi.mock('../../../../services/storage', () => ({
  IndexedDBService: { get: vi.fn(async () => null), set: vi.fn(async () => undefined) },
}));

const WINDOW = {
  workplace: 'Provozně ekonomická fakulta',
  faculty: 'PEF',
  period: 'LS 2026/2027',
  start: '09.12.2026 02:45',
  end: '06.02.2027 23:59',
  open: true,
};

function seed(plan: typeof registracePlan | null = registracePlan) {
  const sp = liveStudyPlan();
  useAppStore.setState({
    language: 'cz',
    userProgramme: 'B-OI',
    zameraniPicks: [],
    mobileSheets: [],
    studyPlanDual: { cz: sp, en: sp },
    registrationSport: { optOut: [], optOutLoaded: true, resolving: null, notFound: null },
    registration: {
      ...initialRegistrationState,
      studium: '100001',
      plan,
      page: { windows: [WINDOW], arch: liveArch, messages: [], predaneObdobi: '' },
    },
  } as never);
}

function Choose() {
  return <ChoosePhase view={useRegistrationView()} onRemoveArch={() => undefined} />;
}
function Screen({ target }: { target: 'extra' | 'zamerani' }) {
  const view = useRegistrationView();
  return <GroupBody target={target === 'extra' ? 'extra' : view.zameraniGroup!} view={view} />;
}
const sheets = () => useAppStore.getState().mobileSheets.map((s) => s.kind);

beforeEach(() => seed());
afterEach(cleanup);

describe('bug 6: one place to search, the Přidat screen', () => {
  it('Výběr has no search field, only a button that opens Přidat', () => {
    render(<Choose />);
    expect(screen.queryByRole('searchbox')).toBeNull();
    fireEvent.click(screen.getAllByTestId('registration-add-entry')[0]!);
    expect(sheets()).toContain('registrationAdd');
  });

  it('with the plan unreadable (P1e), still no field: the button opens Přidat', () => {
    seed(null);
    render(<Choose />);
    expect(screen.queryByRole('searchbox')).toBeNull();
    fireEvent.click(screen.getByTestId('registration-add-entry'));
    expect(sheets()).toContain('registrationAdd');
  });

  it('a group screen has no search field of its own', () => {
    render(<Screen target="zamerani" />);
    expect(screen.queryByRole('searchbox')).toBeNull();
  });

  it('the Přidat screen has the one field, on top, above its subjects', () => {
    useAppStore.getState().addRegistrationPick({
      subjectId: '1',
      addValue: '1',
      code: 'EBC-XYZ',
      name: 'Mimo plán',
      faculty: 'PEF',
      credits: 5,
    });
    render(<Screen target="extra" />);
    const fields = screen.getAllByRole('searchbox');
    expect(fields).toHaveLength(1);
    const rows = screen.getByTestId('registration-extra-rows');
    expect(
      fields[0]!.compareDocumentPosition(rows) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
  });
});
