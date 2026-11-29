import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { STUDY_AIDS } from '../../data/studyAids';

/**
 * Where each link of `src/data/studyAids.ts` is shown, and that BOTH trees show it.
 *
 * mendelu.app's study aids are a link under Předměty. A programme's Discord is
 * not: only informatics students use Discord, so under Předměty it read as noise
 * to everyone else, and it moved to the profile (Tonda 2026-11-28/29, Dominik
 * 2026-11-29). Its audience is still the `study_aids` row (data, matched on the
 * device); what is fixed in code is only the PLACE, like the icon and the URL.
 *
 * The phone and iPad run the mobile tree, the extension the desktop one, so a
 * placement is two mounts. This pins both, so a later "reuse the Předměty row"
 * does not bring the Discord back there or drop it from one product.
 */
const read = (p: string) => readFileSync(resolve(process.cwd(), 'src', p), 'utf8');

describe('study-aids placement', () => {
  it('puts mendelu.app under Předměty and every programme Discord in the profile', () => {
    const home = Object.fromEntries(STUDY_AIDS.map((e) => [e.id, e.home]));
    expect(home['mendelu-app']).toBe('subjects');
    for (const [id, where] of Object.entries(home)) {
      if (id.startsWith('discord-')) expect(where, id).toBe('profile');
    }
  });

  it('the Předměty rows ask for the subjects links only, on both trees', () => {
    for (const f of [
      'components/SubjectsPanel/StudyAidsLink.tsx',
      'components/mobile/screens/subjects/StudyAidsRow.tsx',
    ]) {
      expect(read(f), f).toContain("useStudyAids('subjects')");
      expect(read(f), f).not.toContain("useStudyAids('profile')");
    }
  });

  it('the profile rows ask for the profile links only, and are mounted on both trees', () => {
    for (const f of [
      'components/Sidebar/Profile/CommunityLinks.tsx',
      'components/mobile/screens/profile/CommunityRows.tsx',
    ]) {
      expect(read(f), f).toContain("useStudyAids('profile')");
      expect(read(f), f).not.toContain("useStudyAids('subjects')");
    }
    // Desktop: the profile popup. Phone and iPad: the Profil tab.
    expect(read('components/Sidebar/ProfilePopup.tsx')).toContain('<CommunityLinks');
    expect(read('components/mobile/screens/ProfileScreen.tsx')).toContain('<CommunityRows');
  });
});
