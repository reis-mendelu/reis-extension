import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parsePlanComment } from '../studyPlanComment';

const doc = (name: string) =>
  new DOMParser().parseFromString(
    readFileSync(resolve(__dirname, 'fixtures', name), 'utf8'),
    'text/html'
  );

describe('parsePlanComment (Komentář ke studijnímu plánu)', () => {
  it('a comment with no elective rule gives none (B-OI: goals and profile only)', () => {
    expect(parsePlanComment(doc('study-plan-comment.boi.cz.html'))).toEqual({ elective: [] });
  });

  it('keeps the paragraphs under "Povinně volitelné předměty:", across blocks', () => {
    expect(parsePlanComment(doc('study-plan-comment.ndesg.cz.html'))?.elective).toEqual([
      'Povinností studenta je výběr minimálně jednoho předmětu v AJ z této skupiny povinně volitelných předmětů.',
      'Studenti si z nabídky povinně volitelných předmětů vybírají minimálně 5 předmětů během 4 semestrů studia.',
    ]);
  });

  it('is null on a page with no comment block', () => {
    expect(parsePlanComment(new DOMParser().parseFromString('<p>x</p>', 'text/html'))).toBeNull();
  });
});
