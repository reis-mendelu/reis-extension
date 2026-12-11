import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Two fixes of 2026-12-11, and which tree each belongs to.
 *
 * The plan heading over Předměty (a PEF Finance student saw "Study Plan") is
 * on BOTH trees: the phone's eyebrow in components/mobile/screens/SubjectsScreen.tsx
 * and the extension's components/SubjectsPanel/SubjectsPanelHeader.tsx both read
 * utils/planHeading.ts.
 *
 * The held avatar staying round is the PHONE's only, deliberately: the square
 * was iOS WebKit's long-press highlight and image preview on the photo in
 * components/mobile/screens/profile/ProfileIdentity.tsx. The extension has no
 * long-press and its profile photo raises neither, so there is nothing to fix.
 */
const read = (p: string) => readFileSync(resolve(process.cwd(), 'src', p), 'utf8');

describe('plan heading, both trees', () => {
  it.each([
    'components/mobile/screens/SubjectsScreen.tsx',
    'components/SubjectsPanel/SubjectsPanelHeader.tsx',
  ])('%s heads the plan through planHeading', (file) => {
    expect(read(file)).toMatch(/planHeading\(plan\.title, userProgramme, userSemester\)/);
  });
});

describe('held avatar, phone only', () => {
  it('components/mobile/screens/profile/ProfileIdentity.tsx turns off the tap highlight and callout', () => {
    const src = read('components/mobile/screens/profile/ProfileIdentity.tsx');
    expect(src).toContain('[-webkit-tap-highlight-color:transparent]');
    expect(src).toContain('[-webkit-touch-callout:none]');
  });
});
