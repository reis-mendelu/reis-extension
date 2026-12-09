import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseRegistrationPage } from '../parsePage';
import { classifyAdd } from '../classifyAdd';

const page = (name: string) =>
  parseRegistrationPage(readFileSync(resolve(__dirname, '../__fixtures__', name), 'utf8'));

describe('classifyAdd (the doc\'s "How it talks to IS")', () => {
  it('a mixed send: one in the arch, one "not yet" with its opening time', () => {
    const answer = classifyAdd(page('add-mixed.html'), ['PLA', 'EBC-WGD']);
    expect(answer).toEqual({
      kind: 'answer',
      outcomes: {
        PLA: { kind: 'done' },
        'EBC-WGD': { kind: 'notYet', at: '09.12.2026 02:45' },
      },
    });
  });

  it('"Předmět je již přidaný." is done (IS keeps the first insert time)', () => {
    const answer = classifyAdd(page('add-again.html'), ['PLA']);
    expect(answer).toEqual({ kind: 'answer', outcomes: { PLA: { kind: 'done' } } });
  });

  it('any other red line naming the subject is a refusal, with IS reason word for word', () => {
    const p = page('add-again.html');
    const refused = {
      ...p,
      arch: (p.arch ?? []).filter((r) => r.code !== 'PLA'),
      messages: ['PLA Plavání: Předmět nelze zapsat, nesplněné prerekvizity.'],
    };
    expect(classifyAdd(refused, ['PLA'])).toEqual({
      kind: 'answer',
      outcomes: {
        PLA: { kind: 'refused', reason: 'Předmět nelze zapsat, nesplněné prerekvizity.' },
      },
    });
  });

  it('a subject neither added nor named is retried as "not yet"', () => {
    const p = page('add-again.html');
    const silent = { ...p, messages: [] };
    expect(classifyAdd(silent, ['EBC-XYZ'])).toEqual({
      kind: 'answer',
      outcomes: { 'EBC-XYZ': { kind: 'notYet', at: null } },
    });
  });

  it('no arch table means signed out', () => {
    expect(classifyAdd(page('english-no-arch.html'), ['PLA'])).toEqual({ kind: 'signedOut' });
  });
});
