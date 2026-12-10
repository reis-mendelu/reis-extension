import { describe, it, expect, vi, beforeEach } from 'vitest';

const { ln, openExams, openPoints, openDeadline, track } = vi.hoisted(() => ({
  ln: { addListener: vi.fn() },
  openExams: vi.fn(),
  openPoints: vi.fn(),
  openDeadline: vi.fn(),
  track: vi.fn(),
}));
vi.mock('../../api/featureUsage', () => ({ trackFeatureSignal: track }));
vi.mock('@capacitor/local-notifications', () => ({ LocalNotifications: ln }));
vi.mock('../examReminders', () => ({ openExamsFromNotification: openExams }));
vi.mock('../novinkyTaps', () => ({
  openNovinkyFromNotification: openPoints,
  openDeadlineFromNotification: openDeadline,
}));

import { installNotificationTaps } from '../notificationTaps';

/**
 * A tap that cold-starts the app is retained by Capacitor and handed only to
 * the FIRST listener registered for it, so one listener per feature lost the
 * other feature's taps. One listener hands every tap to every feature, and
 * each ignores the kinds that are not its own.
 */
describe('notification taps', () => {
  beforeEach(() => vi.clearAllMocks());

  it('registers exactly one tap listener', () => {
    installNotificationTaps();
    expect(ln.addListener).toHaveBeenCalledTimes(1);
    expect(ln.addListener.mock.calls[0]![0]).toBe('localNotificationActionPerformed');
  });

  it.each([
    [{ kind: 'exam-opening', key: 'k' }],
    [{ kind: 'zaznamnik-new-points', courseCode: 'EBC-PS' }],
    [{ kind: 'deadline-reminder', group: 'exam' }],
  ])('hands %o to every feature', (extra) => {
    installNotificationTaps();
    const handler = ln.addListener.mock.calls[0]![1];
    handler({ notification: { extra } });
    expect(openExams).toHaveBeenCalledWith(extra);
    expect(openPoints).toHaveBeenCalledWith(extra);
    expect(openDeadline).toHaveBeenCalledWith(extra);
  });

  // Which KIND was tapped, one label each, never which one (spec 2026-12-10).
  it.each([
    [{ kind: 'exam-opening', key: 'k' }, 'notification_tapped_exam'],
    [{ kind: 'deadline-reminder', group: 'exam' }, 'notification_tapped_exam'],
    [{ kind: 'deadline-reminder', group: 'closing' }, 'notification_tapped_deadline'],
    [
      { kind: 'deadline-reminder', group: 'box', courseCode: 'EBC-PS' },
      'notification_tapped_deadline',
    ],
    [{ kind: 'novinky', group: 'terms' }, 'notification_tapped_novinky'],
    [{ kind: 'novinky', group: 'societies', eventId: 'e1' }, 'notification_tapped_novinky'],
    [{ kind: 'zaznamnik-new-points', courseCode: 'EBC-PS' }, 'notification_tapped_novinky'],
  ])('counts a tap on %o as %s and as nothing else', (extra, label) => {
    installNotificationTaps();
    ln.addListener.mock.calls[0]![1]({ notification: { extra } });
    expect(track).toHaveBeenCalledTimes(1);
    expect(track).toHaveBeenCalledWith(label);
  });

  it.each([[{ kind: 'someone-else' }], [undefined], [null]])(
    'does not count a tap on %o, which reIS did not post',
    (extra) => {
      installNotificationTaps();
      ln.addListener.mock.calls[0]![1]({ notification: { extra } });
      expect(track).not.toHaveBeenCalled();
    }
  );

  // Capacitor delivers a retained cold-start tap as soon as the listener is
  // registered, inside addListener. It must still be counted.
  it('counts a cold-start tap delivered at listener install', () => {
    ln.addListener.mockImplementationOnce((_event: string, handler: (e: unknown) => void) => {
      handler({ notification: { extra: { kind: 'exam-opening', key: 'k' } } });
      return Promise.resolve({ remove: vi.fn() });
    });
    installNotificationTaps();
    expect(track).toHaveBeenCalledWith('notification_tapped_exam');
    expect(openExams).toHaveBeenCalled();
  });
});
