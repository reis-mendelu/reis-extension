import { afterEach, describe, expect, it, vi } from 'vitest';

const { track, hosts } = vi.hoisted(() => ({
  track: vi.fn(),
  hosts: [] as Array<{
    onSend?: (o: { late: boolean }) => void;
    onOutcome?: (s: string[]) => void;
  }>,
}));
vi.mock('../../../api/featureUsage', () => ({ trackFeatureSignal: track }));
vi.mock('../../../services/storage', () => ({
  IndexedDBService: { get: vi.fn(async () => null), set: vi.fn(async () => undefined) },
}));
vi.mock('../../../services/registration/registrationSender', () => ({
  armRegistrationSender: (h: (typeof hosts)[number]) => hosts.push(h),
  resetRegistrationSender: vi.fn(),
}));

import { useAppStore } from '../../useAppStore';
import { initialRegistrationState } from '../registration/registrationTypes';
import type { RegSubject } from '../../../api/registration/types';

/**
 * The slice is where a send's counters leave (spec 2026-12-10): it stamps
 * when a pick starts waiting (what `registration_send_late` is measured
 * against) and forwards the sender's reports to `trackFeatureSignal`.
 */
const subject = (code: string): RegSubject => ({
  subjectId: code,
  addValue: code,
  code,
  name: code,
  faculty: 'PEF',
  credits: 5,
});

afterEach(() => {
  useAppStore.setState({ registration: initialRegistrationState });
  track.mockClear();
  hosts.length = 0;
});

describe('registration counters in the slice', () => {
  it("stamps a pick's wait on IS's clock, its companion's too", () => {
    useAppStore.setState({
      registration: { ...initialRegistrationState, clockOffset: 60_000 },
    });
    const before = Date.now() + 60_000;
    useAppStore.getState().addRegistrationPick(subject('TVS-VOL'), { companion: subject('KRED') });
    const after = Date.now() + 60_000;
    for (const p of useAppStore.getState().registration.picks) {
      expect(p.waitingSince).toBeGreaterThanOrEqual(before);
      expect(p.waitingSince).toBeLessThanOrEqual(after);
    }
  });

  it('forwards a send, a late send and its outcome, and nothing for an on-time send', () => {
    useAppStore.getState().addRegistrationPick(subject('EBC-WGD'));
    const host = hosts.at(-1)!;
    host.onSend?.({ late: false });
    expect(track.mock.calls.map(([s]) => s)).toEqual(['registration_send']);
    track.mockClear();
    host.onSend?.({ late: true });
    expect(track.mock.calls.map(([s]) => s)).toEqual([
      'registration_send',
      'registration_send_late',
    ]);
    track.mockClear();
    host.onOutcome?.(['registration_added', 'registration_refused']);
    expect(track.mock.calls.map(([s]) => s)).toEqual([
      'registration_added',
      'registration_refused',
    ]);
  });
});
