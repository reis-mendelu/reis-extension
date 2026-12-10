import { describe, it, expect } from 'vitest';
import { parseBlockReasonPage } from '../blockReasonParser';
import {
  ONE_REASON_PAGE,
  TWO_REASONS_PAGE,
  UNKNOWN_REASON_PAGE,
  LOGIN_PAGE,
} from '../../../../test/fixtures/examBlockReasonPages';

const doc = (html: string) => new DOMParser().parseFromString(html, 'text/html');

describe('parseBlockReasonPage — IS "Zobrazit důvod"', () => {
  it('reads one reason, past the navigation table', () => {
    expect(parseBlockReasonPage(doc(ONE_REASON_PAGE))).toEqual([
      'Na tento termín se ještě nelze přihlašovat. Přihlášení bude možné od 11. 12. 2026 09:00.',
    ]);
  });

  it('reads every reason: the rows after the first have an empty first cell', () => {
    expect(parseBlockReasonPage(doc(TWO_REASONS_PAGE))).toEqual([
      'Existuje přihlášení na termín stejného druhu, ze kterého se lze odhlásit.',
      'Tento termín je již obsazený.',
    ]);
  });

  it('keeps a sentence it does not know, word for word', () => {
    expect(parseBlockReasonPage(doc(UNKNOWN_REASON_PAGE))).toEqual([
      'Termín je vyhrazen pro studenty jiného oboru.',
    ]);
  });

  it('answers null, not "no reason", when the page has no reason table', () => {
    expect(parseBlockReasonPage(doc(LOGIN_PAGE))).toBeNull();
  });

  it('finds the label with a non-breaking space in it, too', () => {
    const html = ONE_REASON_PAGE.replace('Důvod: ', 'Důvod:&nbsp;');
    expect(parseBlockReasonPage(doc(html))).toHaveLength(1);
  });
});
