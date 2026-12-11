import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

/**
 * An exam term whose registration has not opened yet is RED on both trees
 * (Dominik, 2026-12-11): orange read as "go, but hurry", and these cannot be
 * booked at all yet. Orange stays for a first retake (AttemptBadge) and for
 * the watch button, which are other things.
 */
const read = (p: string) => readFileSync(p, 'utf8');

describe('not-yet-open exam terms are red', () => {
  it('phone and iPad: the group dot, the card bar and the "opens" label', () => {
    expect(read('src/components/mobile/screens/exams/ExamGroup.tsx')).toMatch(
      /notYetOpen: \{ dot: 'bg-error', rule: 'border-error\/40' \}/
    );
    expect(read('src/components/mobile/screens/exams/NotYetOpenCard.tsx')).toMatch(
      /accent="error"/
    );
    const status = read('src/components/mobile/screens/exams/TermRowStatus.tsx');
    expect(status).toMatch(/opensLater \?[\s\S]*?text-\[var\(--tone-error\)\]/);
  });

  it('extension: the tile, its countdown, the section label and summary', () => {
    const tile = read('src/components/TermTile.tsx');
    expect(tile).toMatch(/isFuture\s*\n?\s*\? 'bg-error\/5 border-error\/30'/);
    expect(tile).not.toMatch(/isWithinSniperWindow \? 'text-warning'/);
    expect(read('src/components/ExamPanel/ExamSectionCard.tsx')).toMatch(
      /text-\[var\(--tone-error\)\] uppercase tracking-wide">\s*\{t\('exams\.opening'\)\}/
    );
    expect(read('src/components/ExamPanel/TermsSummary.tsx')).toMatch(
      /text-\[var\(--tone-error\)\] tracking-wide/
    );
  });
});
