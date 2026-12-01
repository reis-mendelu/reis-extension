import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';

// VŠE, two ways. At runtime in the one listing it has reports like every UIS
// school (spec 2026-12-01, Q9). Its per-school build (`REIS_SCHOOL=vse`, until
// that spec's PR 8) sends reIS nothing, so there the profile popup offers an
// e-mail the student writes instead (utils/school.ts pins that build's features).
const which = vi.hoisted(() => ({ build: false }));
vi.mock('../../../utils/school', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../../utils/school')>();
  const { SCHOOL_PROFILES, perSchoolBuildFeatures } = await import('../../../utils/schoolProfiles');
  const runtime = real.schoolFor(SCHOOL_PROFILES.vse);
  const build = real.schoolFor({
    ...SCHOOL_PROFILES.vse,
    features: perSchoolBuildFeatures(SCHOOL_PROFILES.vse),
  });
  return {
    ...real,
    currentSchool: {
      ...runtime,
      has: (f: Parameters<typeof runtime.has>[0]) => (which.build ? build : runtime).has(f),
    },
  };
});
vi.mock('../../../services/storage', () => ({
  IndexedDBService: {
    get: vi.fn().mockResolvedValue(undefined),
    set: vi.fn().mockResolvedValue(undefined),
  },
}));
vi.mock('../../../hooks/useUserParams', () => ({ useUserParams: () => ({ params: null }) }));

const { ProfilePopup } = await import('../ProfilePopup');
const { useAppStore } = await import('../../../store/useAppStore');

describe('reporting a bug outside MENDELU', () => {
  beforeEach(() => useAppStore.setState({ language: 'cz' }));

  it('is the report form at VŠE in the one listing', () => {
    which.build = false;
    render(<ProfilePopup isOpen />);
    expect(screen.getByText('Nahlásit chybu / Nápad')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Nahlásit chybu / napsat nám' })).toBeNull();
  });

  it("is an e-mail to reIS in VŠE's own build, not the report form", () => {
    which.build = true;
    render(<ProfilePopup isOpen />);
    const link = screen.getByRole('link', { name: 'Nahlásit chybu / napsat nám' });
    expect(link.getAttribute('href')).toBe('mailto:reis.mendelu@gmail.com');
    expect(screen.queryByText('Nahlásit chybu / Nápad')).not.toBeInTheDocument();
  });
});
