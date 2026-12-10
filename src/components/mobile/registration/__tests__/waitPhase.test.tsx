import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useAppStore } from '../../../../store/useAppStore';
import { initialRegistrationState } from '../../../../store/slices/registration/registrationTypes';
import { WaitPhase } from '../WaitPhase';
import { LastMinutes } from '../LastMinutes';
import type { useRegistrationView } from '../useRegistrationView';

const NOW = Date.UTC(2026, 11, 8, 21, 0); // 22:00 in Prague
const AT = Date.UTC(2026, 11, 9, 1, 45); // 9. 12. 2:45 in Prague

const pick = {
  subjectId: '1',
  addValue: '1:5',
  code: 'EBC-WGD',
  name: 'Webová grafika a design',
  faculty: 'PEF',
  credits: 5,
  openAt: null,
};

function view(missing: number): ReturnType<typeof useRegistrationView> {
  const r = useAppStore.getState().registration;
  return {
    r,
    now: NOW,
    needs: [],
    missing: Array.from({ length: missing }, () => ({
      group: { kind: 'elective', wholePlan: false, subPlan: false, title: '', subjects: [] },
      unit: 'subjects',
      min: 2,
      missing: 1,
      wholeOrdinal: null,
    })),
    semesterCredits: 26,
  } as never;
}

beforeEach(() => {
  useAppStore.setState({
    language: 'cz',
    registration: { ...initialRegistrationState, picks: [pick] },
  } as never);
});
afterEach(cleanup);

describe('Čekání (P2a): the opening card promises nothing (rule 1, 2026-12-10)', () => {
  it('says reIS must be open on an unlocked phone, and not to rely on notifications', () => {
    render(<WaitPhase view={view(0)} at={AT} />);
    expect(screen.getByText('2:45')).toBeInTheDocument();
    expect(screen.getByText('V tu chvíli musíš mít reIS otevřený.')).toBeInTheDocument();
    expect(screen.getByText(/Odemčený telefon, reIS na obrazovce/)).toBeInTheDocument();
    expect(screen.getByText(/Na upozornění nespoléhej/)).toBeInTheDocument();
    expect(screen.getByText(/Když to nestihneš, otevři reIS hned potom/)).toBeInTheDocument();
    expect(screen.getByText('Odešleme 1 předmět · 5 kr.')).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/upozorníme|probudíme|připomeneme/i);
  });

  it('Hotovo with a requirement missing: a warning, the send still goes (rule 5)', () => {
    render(<WaitPhase view={view(1)} at={AT} />);
    expect(screen.queryByText('Všechno vybráno')).toBeNull();
    expect(screen.getByText(/Odešleme, co máš/)).toBeInTheDocument();
  });
});

describe('the last 15 minutes (P2b)', () => {
  const props = { at: AT, now: AT - 750_000, phoneClock: false, onEdit: vi.fn() };

  it('the green chip only while the screen really is held', () => {
    render(<LastMinutes {...props} screenHeld={false} />);
    expect(screen.queryByText('Displej zůstane zapnutý')).toBeNull();
    expect(screen.getByText('Nech displej zapnutý')).toBeInTheDocument();
    cleanup();
    render(<LastMinutes {...props} screenHeld />);
    expect(screen.getByText('Displej zůstane zapnutý')).toBeInTheDocument();
  });

  it('counts down in minutes and seconds, and Upravit výběr goes back', () => {
    render(<LastMinutes {...props} screenHeld />);
    expect(screen.getByText('12 min 30 s')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Upravit výběr' }));
    expect(props.onEdit).toHaveBeenCalled();
  });
});
