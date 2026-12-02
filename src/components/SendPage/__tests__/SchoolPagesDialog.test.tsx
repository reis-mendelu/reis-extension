import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { useAppStore } from '../../../store/useAppStore';
import { currentSchool } from '../../../utils/school';
import { SchoolPagesDialog } from '../SchoolPagesDialog';
import { SchoolPagesRow } from '../../Sidebar/Profile/SchoolPagesRow';

const submitSuggestion = vi.fn();
vi.mock('../../../api/suggestions', () => ({
  submitSuggestion: (...a: unknown[]) => submitSuggestion(...a),
}));
const trackFeatureSignal = vi.fn();
vi.mock('../../../api/featureUsage', () => ({
  trackFeatureSignal: (s: unknown) => trackFeatureSignal(s),
}));
const requestDataConsent = vi.fn();
vi.mock('../../../utils/firefoxDataConsent', async (orig) => ({
  ...(await orig<typeof import('../../../utils/firefoxDataConsent')>()),
  requestDataConsent: (c: unknown) => requestDataConsent(c),
}));

const page = (p: string) => ({
  page: p,
  html: `<p>${p}</p>`,
  bytes: 9,
  removed: {
    name: true,
    studentId: true,
    login: false,
    email: false,
    studyIds: false,
    birthDate: false,
    people: 0,
    contacts: 0,
  },
  gzipBase64: `gz-${p}`,
});

describe('SchoolPagesDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAppStore.setState({ language: 'cz', schoolPages: { status: 'closed' } });
    submitSuggestion.mockResolvedValue({ ok: true });
    requestDataConsent.mockResolvedValue(true);
  });
  afterEach(() => vi.restoreAllMocks());

  it('renders nothing while closed', () => {
    render(<SchoolPagesDialog />);
    expect(screen.queryByTestId('school-pages-dialog')).toBeNull();
  });

  it('names the pages, sends nothing until Odeslat, then sends them all and counts it', async () => {
    useAppStore.setState({
      schoolPages: { status: 'ready', prepared: [page('exams'), page('portal')] as never },
    });
    render(<SchoolPagesDialog />);
    expect(screen.getByText('Poslat stránky vaší školy?')).toBeTruthy();
    expect(
      screen.getByText('Bez tvého jména, čísla studia a jmen lidí. Smažeme je do 30 dnů.')
    ).toBeTruthy();
    expect(screen.queryByTestId('send-page-preview')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Zobrazit, co odešleme' }));
    expect(screen.getByTestId('send-page-preview')).toBeTruthy();
    // The preview's picker is where the pages are named.
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual([
      'Zkoušky',
      'Moje studium',
    ]);
    expect(submitSuggestion).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Odeslat' }));
    await waitFor(() => expect(submitSuggestion).toHaveBeenCalledTimes(1));
    expect(submitSuggestion.mock.calls[0]![1]).toEqual({
      pages: [
        { name: 'exams', gzipBase64: 'gz-exams' },
        { name: 'portal', gzipBase64: 'gz-portal' },
      ],
    });
    expect(requestDataConsent).toHaveBeenCalledWith(['personalCommunications', 'websiteContent']);
    await waitFor(() => expect(trackFeatureSignal).toHaveBeenCalledWith('school_pages_sent'));
    expect(useAppStore.getState().schoolPages.status).toBe('closed');
  });

  it('counts only pages that arrived', async () => {
    submitSuggestion.mockResolvedValue({ ok: true, pageDropped: true });
    useAppStore.setState({ schoolPages: { status: 'ready', prepared: [page('exams')] as never } });
    render(<SchoolPagesDialog />);
    fireEvent.click(screen.getByRole('button', { name: 'Odeslat' }));
    await waitFor(() => expect(submitSuggestion).toHaveBeenCalled());
    expect(trackFeatureSignal).not.toHaveBeenCalled();
  });

  it('says why when reIS has no name to clean with', () => {
    useAppStore.setState({ schoolPages: { status: 'failed', reason: 'noIdentity' } });
    render(<SchoolPagesDialog />);
    expect(screen.getByText(/nezná tvé jméno/)).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Odeslat' }) as HTMLButtonElement).disabled).toBe(
      true
    );
  });
});

describe('SchoolPagesRow', () => {
  afterEach(() => vi.restoreAllMocks());

  it('is not offered at MENDELU (full tier)', () => {
    const { container } = render(<SchoolPagesRow />);
    expect(container.textContent).toBe('');
  });

  it('is offered at a derived school, and opens the sheet', async () => {
    vi.spyOn(currentSchool, 'tier', 'get').mockReturnValue('derived');
    const open = vi.fn(async () => {});
    useAppStore.setState({ openSchoolPages: open });
    render(<SchoolPagesRow />);
    await act(async () => {
      fireEvent.click(screen.getByText('Pomozte reIS s vaší školou'));
    });
    expect(open).toHaveBeenCalled();
  });
});
