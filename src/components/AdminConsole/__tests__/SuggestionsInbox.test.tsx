import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { useAppStore } from '../../../store/useAppStore';
import { SuggestionsInbox } from '../SuggestionsInbox';
import type { SuggestionRow } from '../../../types/suggestions';
import { setPlatform, __resetPlatformForTests } from '../../../platform';
import type { ReisPlatform } from '../../../platform/types';

const row: SuggestionRow = {
  id: 1,
  type: 'bug',
  title: 'Exams empty',
  body: 'Panel stayed empty after enrolling',
  contact: 'student@mendelu.cz',
  screen: 'exams',
  ext_version: '4.0.0',
  browser_name: 'Chrome',
  browser_version: '131',
  viewport: '390x844',
  status: 'new',
  created_at: '2026-08-01T00:00:00.000Z',
};

describe('SuggestionsInbox', () => {
  beforeEach(() => {
    useAppStore.setState({ language: 'en', suggestions: [], suggestionsUnread: 0 });
  });

  afterEach(() => __resetPlatformForTests());

  it('shows an empty state when there is nothing', () => {
    render(<SuggestionsInbox />);
    expect(screen.getByText(/No suggestions yet/i)).toBeInTheDocument();
  });

  it('renders a suggestion with its screen and contact', () => {
    useAppStore.setState({ suggestions: [row], suggestionsUnread: 1 });
    render(<SuggestionsInbox />);
    expect(screen.getByText('Exams empty')).toBeInTheDocument();
    expect(screen.getByText(/exams/)).toBeInTheDocument();
    expect(screen.getByText('student@mendelu.cz')).toBeInTheDocument();
  });

  it('shows the platform and OS a report was sent from, when it has them', () => {
    useAppStore.setState({
      suggestions: [{ ...row, platform: 'ios', os_version: 'iOS 18' }],
    });
    render(<SuggestionsInbox />);
    expect(screen.getByText('ios · iOS 18')).toBeInTheDocument();
  });

  // jsdom has no layout, so the wrap itself cannot be asserted here — it was
  // measured in a real browser (title span scrollWidth 1250 → 239 at 320px).
  // This pins the class that makes it possible: without min-w-0 the flex item's
  // default min-width:auto holds it at the width of an unbreakable title and
  // the row scrolls sideways, pushing the type badge off screen.
  // Reports come from every UIS school since December 2026 (spec 2026-12-01,
  // Q9): a VŠE or ČZU bug must not read as a MENDELU one. MENDELU, the default
  // and nearly every report, stays unlabelled.
  it("names the school a report came from, unless it is MENDELU's", () => {
    useAppStore.setState({
      suggestions: [
        { ...row, id: 1, title: 'From MENDELU', school: 'mendelu' },
        { ...row, id: 2, title: 'From ČZU', school: 'czu' },
      ],
    });
    render(<SuggestionsInbox />);
    expect(screen.getByText('ČZU')).toBeInTheDocument();
    expect(screen.queryByText('MENDELU')).toBeNull();
  });

  it('lets the title shrink so a long unbroken title can wrap', () => {
    useAppStore.setState({ suggestions: [{ ...row, title: 'A'.repeat(120) }] });
    render(<SuggestionsInbox />);
    expect(screen.getByText('A'.repeat(120))).toHaveClass('min-w-0', 'break-words');
  });

  // jsdom has no layout either, so this pins the classes. Both consoles already
  // put the inbox in a pane that scrolls (AdminConsole's flex-1 overflow-y-auto,
  // MobileAdminConsole's h-full overflow-y-auto). A max-h-96 scroller nested in
  // it held the list to 384px and left the rest of the pane empty — measured at
  // tablet and desktop widths, where three cards showed above blank space.
  it('flows in the parent pane instead of scrolling inside a fixed-height box', () => {
    useAppStore.setState({ suggestions: [row] });
    render(<SuggestionsInbox />);
    const list = screen.getByRole('list');
    expect(list.className).not.toMatch(/\bmax-h-/);
    expect(list).not.toHaveClass('overflow-y-auto');
  });

  it('marks a suggestion done through the store', () => {
    const updateSuggestionStatus = vi.fn().mockResolvedValue(undefined);
    useAppStore.setState({ suggestions: [row], suggestionsUnread: 1, updateSuggestionStatus });
    render(<SuggestionsInbox />);
    fireEvent.click(screen.getByRole('button', { name: /Done/i }));
    expect(updateSuggestionStatus).toHaveBeenCalledWith(1, 'done');
  });

  it('offers a reply that opens a Gmail draft in a new tab', () => {
    useAppStore.setState({ suggestions: [row] });
    render(<SuggestionsInbox />);
    const reply = screen.getByRole('link', { name: /Reply/i });
    expect(reply.getAttribute('href')).toMatch(/^https:\/\/mail\.google\.com\/mail\/\?/);
    expect(reply).toHaveAttribute('target', '_blank');
  });

  it('offers no reply when the contact is not an email', () => {
    useAppStore.setState({ suggestions: [{ ...row, contact: '+420 777 123 456' }] });
    render(<SuggestionsInbox />);
    expect(screen.getByText('+420 777 123 456')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Reply/i })).toBeNull();
  });

  // No target on the native app: a _blank link is intercepted by
  // installExternalLinkHandler, and a mailto: is left to the WebView, which
  // hands it to the phone's mail app.
  it('replies through mailto: in the native app', () => {
    setPlatform({ kind: 'capacitor' } as ReisPlatform);
    useAppStore.setState({ suggestions: [row] });
    render(<SuggestionsInbox />);
    const reply = screen.getByRole('link', { name: /Reply/i });
    expect(reply.getAttribute('href')).toMatch(/^mailto:student@mendelu\.cz\?/);
    expect(reply).not.toHaveAttribute('target');
  });

  it('shows attachment badges from the counts, without loading anything', () => {
    const load = vi.fn();
    useAppStore.setState({
      suggestions: [{ ...row, attachments: { has_screenshot: true, diagnostics_count: 4 } }],
      loadSuggestionAttachments: load,
    });
    render(<SuggestionsInbox />);
    expect(screen.getByText(/screenshot/i)).toBeInTheDocument();
    expect(screen.getByText(/Log entries: 4/i)).toBeInTheDocument();
    expect(load).not.toHaveBeenCalled();
  });

  it('offers no attachments button when a report has none', () => {
    useAppStore.setState({ suggestions: [{ ...row, attachments: null }] });
    render(<SuggestionsInbox />);
    expect(screen.queryByRole('button', { name: /Attachments/i })).not.toBeInTheDocument();
  });

  it('loads attachments on demand and shows the screenshot and log', () => {
    const load = vi.fn();
    useAppStore.setState({
      suggestions: [{ ...row, attachments: { has_screenshot: true, diagnostics_count: 1 } }],
      loadSuggestionAttachments: load,
      suggestionAttachments: {},
    });
    render(<SuggestionsInbox />);
    fireEvent.click(screen.getByRole('button', { name: /Attachments/i }));
    expect(load).toHaveBeenCalledWith(1);

    act(() =>
      useAppStore.setState({
        suggestionAttachments: {
          1: {
            screenshot: 'data:image/jpeg;base64,/9j/AA==',
            diagnostics: {
              entries: [
                {
                  t: 0,
                  level: 'error',
                  source: 'content',
                  ctx: 'Api.fetchExams',
                  status: 503,
                  msg: 'boom',
                },
              ],
              env: { platform: 'ios', os: 'iOS 26', lang: 'cz', online: true, uptimeS: 5 },
              sync: {
                lastSync: null,
                isSyncing: false,
                schedule: 'success',
                exams: 'error',
                scheduleCount: 1,
                examsCount: 0,
                examsFetchedAt: null,
              },
            },
          },
        },
      })
    );
    expect(screen.getByRole('img', { name: /Screenshot from the report/i })).toHaveAttribute(
      'src',
      'data:image/jpeg;base64,/9j/AA=='
    );
    expect(screen.getByText(/Api.fetchExams/)).toBeInTheDocument();
    expect(screen.getByText(/iOS 26/)).toBeInTheDocument();
  });

  /**
   * Návrhy #26 read "sync success/success · 0 exams" — the cache read, which
   * says nothing about whether IS answered. A newer build says which domains a
   * sync got an answer for, and whether the last run failed.
   */
  function openWithSync(sync: Record<string, unknown>) {
    useAppStore.setState({
      suggestions: [{ ...row, attachments: { has_screenshot: false, diagnostics_count: 0 } }],
      loadSuggestionAttachments: vi.fn(),
      suggestionAttachments: {
        1: {
          screenshot: null,
          diagnostics: {
            entries: [],
            env: { platform: 'android', os: 'Android 17', lang: 'cz', online: true, uptimeS: 5 },
            sync: {
              lastSync: null,
              isSyncing: false,
              schedule: 'success',
              exams: 'success',
              scheduleCount: 136,
              examsCount: 0,
              examsFetchedAt: null,
              ...sync,
            },
          },
        },
      },
    } as never);
    render(<SuggestionsInbox />);
    fireEvent.click(screen.getByRole('button', { name: /Attachments/i }));
  }

  it('says which domains a sync got an answer for', () => {
    openWithSync({ firstSyncSettled: true, syncLoaded: ['schedule'], syncFailed: true });
    expect(screen.getByText(/answered this session schedule/)).toBeInTheDocument();
    expect(screen.getByText(/last run failed/)).toBeInTheDocument();
  });

  it('says nothing answered rather than implying success', () => {
    openWithSync({ firstSyncSettled: true, syncLoaded: [], syncFailed: false });
    expect(screen.getByText(/answered this session nothing/)).toBeInTheDocument();
  });

  it('still renders a 5.3.0 payload without the new fields', () => {
    openWithSync({});
    expect(screen.getByText(/136 lessons/)).toBeInTheDocument();
    expect(screen.queryByText(/answered/)).toBeNull();
    expect(screen.queryByText(/syllabus/)).toBeNull();
  });

  it('shows a count the build did not send as — rather than 0', () => {
    openWithSync({ subjects: 'none' });
    expect(
      screen.getByText(/subjects none · — subjects · — syllabus \(— empty\)/)
    ).toBeInTheDocument();
  });

  /** Suggestions 41/42 had a subjects report with no subjects line at all. */
  it('shows what the app held for subjects, syllabus and zápisník', () => {
    openWithSync({
      firstSyncSettled: true,
      syncLoaded: ['schedule', 'exams', 'subjects'],
      subjects: 'success',
      subjectsCount: 0,
      syllabusCount: 4,
      syllabusEmpty: 1,
      zaznamnikCount: 3,
      zaznamnikFailed: 1,
      zaznamnikEmpty: 2,
    });
    expect(
      screen.getByText(
        /subjects success · 0 subjects · 4 syllabus \(1 empty\) · 3 zaznamnik \(1 failed, 2 empty\)/
      )
    ).toBeInTheDocument();
  });

  /** Suggestion 46: Předměty draws from the study plan; the row said nothing about it. */
  it('shows the study plan Předměty draws from', () => {
    openWithSync({ studyPlan: 'success', planBlocks: 1, planSubjects: 7, planEnrolledNow: 0 });
    expect(
      screen.getByText(/plan success · 1 semester blocks · 7 subjects · 0 enrolled now/)
    ).toBeInTheDocument();
  });

  it('shows no plan line for a build that did not send one', () => {
    openWithSync({ subjects: 'success' });
    expect(screen.queryByText(/semester blocks/)).toBeNull();
  });
});
