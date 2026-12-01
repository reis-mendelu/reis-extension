import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { currentSchool } from '../../../utils/school';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { useAppStore } from '../../../store/useAppStore';
import { UnreadablePage } from '../UnreadablePage';

const submitSuggestion = vi.fn();
vi.mock('../../../api/suggestions', () => ({
  submitSuggestion: (...args: unknown[]) => submitSuggestion(...args),
}));

const preparePage = vi.fn();
vi.mock('../../../api/sendPage/preparePage', () => ({
  preparePage: (p: unknown) => preparePage(p),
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

const PREPARED = {
  page: 'exams',
  html: '<!DOCTYPE html><html><head></head><body><p>Osoba 1</p></body></html>',
  bytes: 38 * 1024,
  removed: {
    name: true,
    studentId: true,
    login: false,
    email: false,
    studyIds: false,
    birthDate: false,
    people: 14,
    contacts: 0,
  },
  gzipBase64: 'H4sIAAAA',
};

describe('UnreadablePage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAppStore.setState({ studiumId: '1', obdobiId: '2', studentId: '3', language: 'cz' });
    preparePage.mockResolvedValue({ ok: true, prepared: PREPARED });
    submitSuggestion.mockResolvedValue({ ok: true });
    requestDataConsent.mockResolvedValue(true);
  });

  afterEach(() => vi.restoreAllMocks());

  it('at MENDELU the page is a breakage of ours, at a derived school "zatím neumíme"', () => {
    const { unmount } = render(<UnreadablePage page="exams" />);
    expect(screen.getByText('Tuhle stránku z IS jsme nepřečetli')).toBeTruthy();
    expect(screen.queryByText('U vaší školy to zatím neumíme')).toBeNull();
    unmount();
    vi.spyOn(currentSchool, 'tier', 'get').mockReturnValue('derived');
    render(<UnreadablePage page="exams" />);
    expect(screen.getByText('U vaší školy to zatím neumíme')).toBeTruthy();
  });

  it('links to the page in IS and offers to send it', () => {
    render(<UnreadablePage page="exams" />);
    const link = screen.getByRole('link', { name: /Otevřít v IS/ });
    expect(link.getAttribute('href')).toContain('/auth/student/terminy_seznam.pl?studium=1');
    expect(screen.getByRole('button', { name: /Poslat nám tuto stránku/ })).toBeTruthy();
  });

  it('fetches nothing until the student taps, and sends nothing until Odeslat', async () => {
    render(<UnreadablePage page="exams" />);
    expect(preparePage).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /Poslat nám tuto stránku/ }));
    expect(preparePage).toHaveBeenCalledWith('exams');
    expect(screen.getByText('Poslat stránku Zkoušky?')).toBeTruthy();
    await screen.findByText('Bez tvého jména, čísla studia a jmen lidí. Smažeme ji do 30 dnů.');
    // One line and the page itself: the preview is closed until asked for.
    expect(screen.queryByTestId('send-page-preview')).toBeNull();
    expect(submitSuggestion).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Zobrazit, co odešleme' }));
    expect(screen.getByTestId('send-page-preview').getAttribute('sandbox')).toBe('');

    fireEvent.click(screen.getByRole('button', { name: 'Odeslat' }));
    await waitFor(() => expect(submitSuggestion).toHaveBeenCalledTimes(1));
    expect(requestDataConsent).toHaveBeenCalledWith(['personalCommunications', 'websiteContent']);
    const [draft, attachments] = submitSuggestion.mock.calls[0]!;
    expect(draft).toMatchObject({ type: 'bug' });
    expect(attachments).toEqual({ page: { name: 'exams', gzipBase64: 'H4sIAAAA' } });
    // Counted once the page arrived (Count what you ship).
    await waitFor(() => expect(trackFeatureSignal).toHaveBeenCalledWith('page_sent'));
  });

  it('Firefox consent declined: nothing is sent', async () => {
    requestDataConsent.mockResolvedValue(false);
    render(<UnreadablePage page="exams" />);
    fireEvent.click(screen.getByRole('button', { name: /Poslat nám tuto stránku/ }));
    await screen.findByText('Bez tvého jména, čísla studia a jmen lidí. Smažeme ji do 30 dnů.');
    fireEvent.click(screen.getByRole('button', { name: 'Odeslat' }));
    await waitFor(() => expect(requestDataConsent).toHaveBeenCalled());
    expect(submitSuggestion).not.toHaveBeenCalled();
    expect(trackFeatureSignal).not.toHaveBeenCalled();
  });

  it('Zrušit sends nothing', async () => {
    render(<UnreadablePage page="exams" />);
    fireEvent.click(screen.getByRole('button', { name: /Poslat nám tuto stránku/ }));
    await screen.findByText('Bez tvého jména, čísla studia a jmen lidí. Smažeme ji do 30 dnů.');
    fireEvent.click(screen.getAllByRole('button', { name: 'Zrušit' })[1]!);
    expect(screen.queryByTestId('send-page-dialog')).toBeNull();
    expect(submitSuggestion).not.toHaveBeenCalled();
  });

  it('a lapsed IS session is said plainly and Odeslat stays off', async () => {
    preparePage.mockResolvedValue({ ok: false, reason: 'signedOut' });
    render(<UnreadablePage page="exams" />);
    fireEvent.click(screen.getByRole('button', { name: /Poslat nám tuto stránku/ }));
    await screen.findByText(/Přihlášení do IS vypršelo/);
    expect((screen.getByRole('button', { name: 'Odeslat' }) as HTMLButtonElement).disabled).toBe(
      true
    );
  });
});
