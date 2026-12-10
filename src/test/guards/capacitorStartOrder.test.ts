import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * A notification tap that cold-starts the app is delivered the moment the tap
 * listener is installed (src/mobile/notificationTaps.ts), and it is counted
 * then (`notification_tapped_*`, spec 2026-12-10). The count needs the install
 * id, which needs the platform. So the platform must be installed BEFORE the
 * listener: a reorder of capacitor/startApp.ts would drop those taps from the
 * count silently, with nothing on screen to say so.
 */
const START = readFileSync(resolve(process.cwd(), 'capacitor/startApp.ts'), 'utf8');

describe('capacitor start order', () => {
  it('installs the platform before the notification tap listener', () => {
    const platform = START.indexOf("import './installCapacitorPlatform';");
    const taps = START.indexOf('installNotificationTaps();');
    expect(platform).toBeGreaterThanOrEqual(0);
    expect(taps).toBeGreaterThan(platform);
  });
});
