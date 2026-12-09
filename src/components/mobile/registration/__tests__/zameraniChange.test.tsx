import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { RegistrationGroupCard } from '../RegistrationGroupCard';
import { useAppStore } from '../../../../store/useAppStore';
import type { GroupNeed } from '../../../../services/registration/requirements';
import type { useZameraniFilter } from '../useZameraniFilter';

const WEB = 'vyvoj webovych aplikaci';
const DATA = 'datova analytika';

const need: GroupNeed = {
  group: {
    title: 'Povinně volitelné',
    kind: 'elective',
    minCount: 1,
    wholePlan: false,
    subPlan: false,
    placeholderRows: 0,
    subjects: [
      {
        subjectId: '1',
        addValue: '1:5',
        code: 'EBC-WGD',
        name: 'Webová grafika',
        faculty: 'PEF',
        credits: 5,
      },
    ],
  },
  index: 1,
  unit: 'subjects',
  min: 1,
  have: 0,
  done: 0,
  picked: 0,
  missing: 1,
  dueNow: false,
  tone: 'short',
  wholeOrdinal: null,
  coveredByCurrent: null,
  compulsoryMissing: [],
};

/** The shared picks (useZameraniPicks) as the card sees them, minimum 1. */
function Card() {
  const [picks, setPicks] = useState(new Set([WEB]));
  const toggle = (k: string) =>
    setPicks((p) => {
      const n = new Set(p);
      if (n.has(k)) n.delete(k);
      else n.add(k);
      return n;
    });
  const zam = {
    zameranis: [
      { name: 'Zaměření: Vývoj webových aplikací', description: '', subjects: [] },
      { name: 'Zaměření: Datová analytika', description: '', subjects: [] },
    ],
    minimum: 1,
    pickedNames: [...picks].map((k) =>
      k === DATA ? 'Datová analytika' : 'Vývoj webových aplikací'
    ),
    picks,
    togglePick: toggle,
    visible: () => true,
    labelOf: () => null,
    groupHasZamerani: () => true,
    needsChoice: picks.size < 1,
  } as unknown as ReturnType<typeof useZameraniFilter>;
  return <RegistrationGroupCard need={need} zam={zam} specializace={null} />;
}

describe('Změnit on the zaměření line (Pixel, 9 Dec)', () => {
  beforeEach(() => {
    const s = useAppStore.getState();
    useAppStore.setState({
      language: 'cz',
      registration: {
        ...s.registration,
        picks: [],
        page: { windows: [], arch: [], messages: [], predaneObdobi: '' },
      },
    } as never);
  });
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('reopens the chooser with the current picks, and Hotovo closes it', () => {
    render(<Card />);
    expect(screen.queryByTestId('registration-zamerani-chooser')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Změnit' }));
    expect(screen.getByTestId('registration-zamerani-chooser')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Vývoj webových aplikací/ })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    fireEvent.click(screen.getByRole('button', { name: /Datová analytika/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Hotovo' }));
    expect(screen.queryByTestId('registration-zamerani-chooser')).toBeNull();
    expect(screen.getByText(/Datová analytika/)).toBeInTheDocument();
  });

  it('Hotovo waits until the minimum is picked', () => {
    render(<Card />);
    fireEvent.click(screen.getByRole('button', { name: 'Změnit' }));
    fireEvent.click(screen.getByRole('button', { name: /Vývoj webových aplikací/ }));
    expect(screen.getByRole('button', { name: 'Hotovo' })).toBeDisabled();
  });
});
