import { LocalNotifications } from '@capacitor/local-notifications';
import { openExamsFromNotification } from './examReminders';
import { openDeadlineFromNotification, openNovinkyFromNotification } from './novinkyTaps';
import { notificationTapSignal } from './notificationTapSignal';
import { trackFeatureSignal } from '../api/featureUsage';

/**
 * The ONE listener for taps on reIS's local notifications, on iOS and Android.
 *
 * A tap that cold-starts the app arrives before any JS listener exists.
 * Capacitor retains it and hands it only to the FIRST listener registered for
 * it (Plugin.java on Android, CAPPlugin.m on iOS). With one listener per
 * feature, whichever installed first swallowed the other feature's taps. So
 * every tap goes to every feature, and each ignores kinds that are not its own.
 *
 * Installed from capacitor/startApp before either feature, and after the
 * platform (its first import): the tap counter needs the install id, so a
 * cold-start tap, delivered as soon as this listener exists, still counts
 * (capacitorStartOrder.test.ts).
 */
export function installNotificationTaps(): void {
  void LocalNotifications.addListener('localNotificationActionPerformed', ({ notification }) => {
    // Which KIND was tapped, never which one (spec 2026-12-10).
    const signal = notificationTapSignal(notification.extra);
    if (signal) void trackFeatureSignal(signal);
    openExamsFromNotification(notification.extra);
    openNovinkyFromNotification(notification.extra);
    openDeadlineFromNotification(notification.extra);
  });
}
