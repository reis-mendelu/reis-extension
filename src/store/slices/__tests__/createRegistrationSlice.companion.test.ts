import { afterEach, describe, expect, it, vi } from 'vitest';
import { useAppStore } from '../../useAppStore';
import { initialRegistrationState } from '../registration/registrationTypes';
import type { RegSubject } from '../../../api/registration/types';

vi.mock('../../../services/storage', () => ({
  IndexedDBService: { get: vi.fn(async () => null), set: vi.fn(async () => undefined) },
}));

const subject = (code: string): RegSubject => ({
  subjectId: code,
  addValue: code,
  code,
  name: code,
  faculty: 'CSA',
  credits: 1,
});

afterEach(() => useAppStore.setState({ registration: initialRegistrationState }));

describe('addRegistrationPick with a companion (decision 22)', () => {
  it('waits the companion right behind its lead, marked to go after it', () => {
    useAppStore.getState().addRegistrationPick(subject('TVS-VOL'), { companion: subject('KRED') });
    const picks = useAppStore.getState().registration.picks;
    expect(picks.map((p) => [p.code, p.after])).toEqual([
      ['TVS-VOL', undefined],
      ['KRED', 'TVS-VOL'],
    ]);
  });

  it('removing the lead removes its companion', () => {
    const s = useAppStore.getState();
    s.addRegistrationPick(subject('TVS-VOL'), { companion: subject('KRED') });
    s.addRegistrationPick(subject('EBC-WGD'));
    useAppStore.getState().removeRegistrationPick('TVS-VOL');
    expect(useAppStore.getState().registration.picks.map((p) => p.code)).toEqual(['EBC-WGD']);
  });

  it('a companion already waiting is not added twice', () => {
    const s = useAppStore.getState();
    s.addRegistrationPick(subject('TVS-VOL'), { companion: subject('KRED') });
    s.addRegistrationPick(subject('TVS-BAD'), { companion: subject('KRED') });
    expect(useAppStore.getState().registration.picks.filter((p) => p.code === 'KRED')).toHaveLength(
      1
    );
  });

  it('a companion for a lead already waiting goes behind it; the lead keeps its place and time', () => {
    const s = useAppStore.getState();
    s.addRegistrationPick(subject('TVS-VOL'));
    s.addRegistrationPick(subject('TVS-BAD'));
    const r = useAppStore.getState().registration;
    useAppStore.setState({
      registration: { ...r, picks: r.picks.map((p) => ({ ...p, openAt: '2026-12-10T08:00' })) },
    });
    const vol = useAppStore.getState().registration.picks[0]!;
    useAppStore.getState().addRegistrationPick(vol, { companion: subject('KRED') });
    expect(
      useAppStore.getState().registration.picks.map((p) => [p.code, p.after, p.openAt])
    ).toEqual([
      ['TVS-VOL', undefined, '2026-12-10T08:00'],
      ['KRED', 'TVS-VOL', null],
      ['TVS-BAD', undefined, '2026-12-10T08:00'],
    ]);
  });
});
