import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * RE-004: a society event's system notification says what, when and where
 * ("Workshop EY · St 9. 12. 17:00 · Orlí 36", mockup m4) and a tap opens the
 * event's card. That is the phone and the iPad only, on purpose: the extension
 * posts no system notifications at all (desktopHasNoNewPointsNotification: no
 * `notifications` permission, so no new store review). Both trees still show
 * the same when-and-where on the event's row in Novinky (NotificationItem,
 * through the shared eventWhenOf), and tapping that row opens the same card
 * (useOpenNotification). Both halves are pinned here.
 *
 * Named so the tree-parity hook clears these phone-only files:
 * src/mobile/novinkyPost.ts, src/mobile/novinkyTaps.ts.
 */
const read = (p: string) => readFileSync(resolve(process.cwd(), p), 'utf8');
const importersOf = (module: string) => {
  try {
    // Double quotes: execSync runs cmd.exe on Windows, where single quotes are literal.
    return execSync(
      `git grep -l --untracked -E "from '[^']*/${module}'" -- src capacitor ":!*__tests__*" ":!src/test/guards"`,
      { encoding: 'utf8' }
    )
      .split('\n')
      .filter(Boolean)
      .sort();
  } catch (err) {
    if ((err as { status?: number }).status === 1) return [];
    throw err;
  }
};

describe('event notifications: the phone posts them, both trees show the row', () => {
  it('the post and the tap are reached from src/mobile only', () => {
    for (const path of [...importersOf('novinkyPost'), ...importersOf('novinkyTaps')]) {
      expect(path).toMatch(/^src\/mobile\//);
    }
  });

  it('the notification carries the event, and the tap opens its card', () => {
    expect(read('src/mobile/novinkyPost.ts')).toContain('eventId: only.id');
    expect(read('src/mobile/novinkyTaps.ts')).toContain('focusEventById(id');
  });

  it('the Novinky row on both trees says when and where from the same helper', () => {
    expect(read('src/components/Notifications/NotificationItem.tsx')).toContain('eventWhenOf(');
    expect(read('src/utils/novinky/pushText.ts')).toContain('eventWhenOf(');
    expect(read('src/hooks/useOpenNotification.ts')).toContain('focusEventById(n.id');
  });
});
