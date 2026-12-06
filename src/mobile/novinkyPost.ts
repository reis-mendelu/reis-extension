import { LocalNotifications } from '@capacitor/local-notifications';
import { Capacitor } from '@capacitor/core';
import { translate } from '../i18n/translate';
import type { PushGroup, PushKind } from '../utils/novinky/pushPlan';
import { pushText } from '../utils/novinky/pushText';

/** Tags ours, so a tap handler or a cleanup never touches another feature's. */
export const NOVINKY_KIND = 'novinky';

/**
 * One channel per kind, so a student can mute "Od spolků" alone. Importance 2
 * (low: no sound, no heads-up): these are posted while reIS is open, and the
 * agreed rule is that such a notification goes quietly into the shade. A
 * channel's importance cannot change once created, hence new ids rather than
 * reusing `reis-zaznamnik-points` (importance 4), which install deletes.
 */
const CHANNEL: Record<PushKind, { id: string; name: string }> = {
  terms: { id: 'reis-novinky-terms', name: 'novinkyPush.channelTerms' },
  points: { id: 'reis-novinky-points', name: 'novinkyPush.channelPoints' },
  boxes: { id: 'reis-novinky-boxes', name: 'novinkyPush.channelBoxes' },
  societies: { id: 'reis-novinky-societies', name: 'novinkyPush.channelSocieties' },
};

/**
 * Android's channel per kind, created before the caller's last re-check of
 * what may be posted: postGroups itself then awaits nothing but the post.
 */
export async function ensureChannels(groups: PushGroup[], language: string): Promise<void> {
  const t = (key: string) => translate(language, key);
  // iOS has no channels; the call rejects there.
  if (Capacitor.getPlatform() === 'android') {
    for (const g of groups) {
      await LocalNotifications.createChannel({
        id: CHANNEL[g.kind].id,
        name: t(CHANNEL[g.kind].name),
        importance: 2,
      });
    }
  }
}

/** The last notification id handed out (see postGroups). */
let lastId = 0;

/**
 * Posts one notification per kind, now (never scheduled for later). Stops when
 * `current` turns false: a sign-out between the awaits.
 */
export async function postGroups(
  groups: PushGroup[],
  language: string,
  current: () => boolean
): Promise<void> {
  const t = (key: string, params?: Record<string, string | number>) =>
    translate(language, key, params);
  const locale = language === 'en' ? 'en-US' : 'cs-CZ';
  if (!current()) return;
  // Seconds since the epoch fit the plugin's int32 id and grow across launches;
  // never below the last id used, so a batch a second later cannot reuse one
  // and replace a notification the student has not read.
  const base = Math.max(Math.floor(Date.now() / 1000), lastId + 1);
  lastId = base + groups.length - 1;
  await LocalNotifications.schedule({
    notifications: groups.map((g, i) => {
      const codes = [...new Set(g.rows.map((r) => r.courseCode).filter(Boolean))];
      const [only] = g.rows;
      return {
        id: base + i,
        ...pushText(g, t, locale),
        channelId: CHANNEL[g.kind].id,
        // The plugin defaults this to true and, on Android 12+ without
        // SCHEDULE_EXACT_ALARM, opens "Alarms & reminders" first.
        isExactNotification: false,
        extra: {
          kind: NOVINKY_KIND,
          group: g.kind,
          courseCode: codes.length === 1 ? codes[0] : null,
          // One society event: a tap opens its card (novinkyTaps, RE-004).
          ...(g.kind === 'societies' && g.rows.length === 1 && only ? { eventId: only.id } : {}),
        },
      };
    }),
  });
}
