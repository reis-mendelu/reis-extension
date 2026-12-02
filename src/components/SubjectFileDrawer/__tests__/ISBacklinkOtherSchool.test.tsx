import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ISBacklink } from '../ISBacklink';

// A VŠE student must not be sent to "IS MENDELU": the link names their own IS.
vi.mock('../../../utils/school', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../../utils/school')>();
  const { SCHOOL_PROFILES } = await import('../../../utils/schoolProfiles');
  return { ...real, currentSchool: real.schoolFor(SCHOOL_PROFILES.vse) };
});

describe('ISBacklink at another school', () => {
  it("names the student's own school, not MENDELU", () => {
    render(<ISBacklink href="https://insis.vse.cz/auth/" />);
    expect(screen.getByText('IS VŠE')).toBeTruthy();
    expect(screen.queryByText('IS MENDELU')).toBeNull();
  });
});
