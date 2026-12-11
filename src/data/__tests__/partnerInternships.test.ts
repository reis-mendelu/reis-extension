import { describe, expect, it } from 'vitest';
import { PARTNER_INTERNSHIPS } from '../partnerInternships';

describe('PARTNER_INTERNSHIPS', () => {
  it('lists EY’s programme site first, then its Brno job (Tonda, 2026-11-29)', () => {
    const ey = PARTNER_INTERNSHIPS.filter((i) => i.partnerId === 'ey');
    expect(ey.map((i) => i.url)).toEqual([
      'https://cestasey.cz/volne-pozice?experienceRequired=student,absolvent',
      'https://cestasey.cz/volne-pozice/2001464139-audit-support-specialist---centrum-auditnich-sluzeb',
    ]);
  });

  it('gives every card its own click label, since each count is handed to the partner', () => {
    const labels = PARTNER_INTERNSHIPS.map((i) => i.clickSignal);
    expect(new Set(labels).size).toBe(labels.length);
  });
});
