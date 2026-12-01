import { describe, expect, it } from 'vitest';
import { frameUrl } from '../frameUrl';
import { schoolIdFromParam } from '../../utils/school';
import { SCHOOL_PROFILES } from '../../utils/schoolProfiles';

const MAIN = 'chrome-extension://abc/main.html';

describe('the iframe URL', () => {
  it('is unchanged for MENDELU: a missing parameter means MENDELU', () => {
    expect(frameUrl(MAIN, 'mendelu')).toBe(MAIN);
  });

  it('names any other school in ?school=', () => {
    expect(frameUrl(MAIN, 'czu')).toBe(`${MAIN}?school=czu`);
  });

  it('round-trips every school through the frame’s own reading of it', () => {
    for (const id of Object.keys(SCHOOL_PROFILES) as (keyof typeof SCHOOL_PROFILES)[]) {
      const search = new URL(frameUrl(MAIN, id)).searchParams.get('school');
      expect(schoolIdFromParam(search)).toBe(id);
    }
  });
});
