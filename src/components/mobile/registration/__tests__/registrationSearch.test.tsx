import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { RegistrationSearch } from '../RegistrationSearch';
import { useAppStore } from '../../../../store/useAppStore';
import { initialRegistrationState } from '../../../../store/slices/registration/registrationTypes';
import type { ArchRow, RegSubject } from '../../../../api/registration/types';

vi.mock('../../../../services/storage', () => ({
  IndexedDBService: { get: vi.fn(async () => null), set: vi.fn(async () => undefined) },
}));

const subject = (code: string, faculty: string): RegSubject => ({
  subjectId: code,
  addValue: code,
  code,
  name: `${code} – předmět`,
  faculty,
  credits: 5,
});

const KRAR = subject('KRAR1', 'ZF');
const KRACH = subject('KRACH', 'ZF');

const archRow = (code: string, faculty: string): ArchRow => ({
  code,
  name: code,
  subjectId: code,
  faculty,
  required: true,
  credits: 5,
  insertedAt: '',
  limit: null,
  rank: null,
  rowId: null,
  met: null,
  reasons: [],
  exemption: null,
});

function setup(search: (text: string) => Promise<RegSubject[]>, arch: ArchRow[] = []) {
  const io = useAppStore.getState().registrationIo;
  useAppStore.setState({
    language: 'cz',
    registrationIo: {
      ...io,
      search: vi.fn(async (_ctx, text: string) => ({
        results: await search(text),
        page: { windows: [], arch, messages: [], predaneObdobi: '' },
      })),
    },
    registration: {
      ...initialRegistrationState,
      page: { windows: [], arch, messages: [], predaneObdobi: '' },
    },
  } as never);
  render(<RegistrationSearch />);
  return screen.getByRole('searchbox');
}

function submit(input: HTMLElement, text: string) {
  fireEvent.change(input, { target: { value: text } });
  fireEvent.submit(input.closest('form')!);
}

const names = () => screen.queryAllByTestId('registration-subject').map((r) => r.textContent);

describe('Přidat search (Pixel, 9 Dec)', () => {
  const io = useAppStore.getState().registrationIo;
  beforeEach(() => useAppStore.setState({ registration: initialRegistrationState }));
  afterEach(() => {
    cleanup();
    useAppStore.setState({ registrationIo: io, registration: initialRegistrationState });
  });

  it('clearing the field clears the hits and their Přidat buttons', async () => {
    const input = setup(async () => [KRAR, KRACH]);
    submit(input, 'kraj');
    await waitFor(() => expect(names()).toHaveLength(2));
    fireEvent.change(input, { target: { value: '' } });
    expect(names()).toHaveLength(0);
    expect(screen.queryByRole('button', { name: 'Přidat' })).toBeNull();
  });

  it('an answer for a query cleared meanwhile does not bring the hits back', async () => {
    let answer: (r: RegSubject[]) => void = () => undefined;
    const input = setup(() => new Promise((res) => (answer = res)));
    submit(input, 'kraj');
    expect(screen.getByText('Hledám…')).toBeInTheDocument();
    fireEvent.change(input, { target: { value: '' } });
    await act(async () => answer([KRAR, KRACH]));
    expect(names()).toHaveLength(0);
    expect(screen.queryByText('Hledám…')).toBeNull();
  });

  it("lists the student's own faculty first, then the rest in IS's order, sports included", async () => {
    const input = setup(
      async () => [
        subject('ZF-1', 'ZF'),
        subject('TVS-VOL', 'CSA'),
        subject('EBC-1', 'PEF'),
        subject('ZF-2', 'ZF'),
        subject('EBC-2', 'PEF'),
      ],
      [archRow('EBC-FJP', 'PEF')]
    );
    submit(input, 'xx');
    // Own faculty in its card; the others folded under "Jiné fakulty · 3" (mockup P1c).
    await waitFor(() => expect(names()).toHaveLength(2));
    fireEvent.click(screen.getByRole('button', { name: /Jiné fakulty · 3/ }));
    expect(names()).toHaveLength(5);
    expect(names().map((n) => /^(\S+) –/.exec(n ?? '')?.[1])).toEqual([
      'EBC-1',
      'EBC-2',
      'ZF-1',
      'TVS-VOL',
      'ZF-2',
    ]);
  });

  it('with nothing of its own faculty, the other faculties are open', async () => {
    const input = setup(async () => [KRAR, KRACH], [archRow('EBC-FJP', 'PEF')]);
    submit(input, 'kraj');
    await waitFor(() => expect(names()).toHaveLength(2));
    expect(screen.queryByRole('button', { name: /Jiné fakulty/ })).toBeNull();
  });
});
