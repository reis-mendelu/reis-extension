import { describe, it, expect, vi, beforeEach } from 'vitest';

const fetchWithAuth = vi.fn();
vi.mock('../client', () => ({ fetchWithAuth: (...a: unknown[]) => fetchWithAuth(...a) }));

import { fetchBlockReasons } from '../examBlockReason';
import { NO_CREDIT_PAGE, LOGIN_PAGE } from '../../test/fixtures/examBlockReasonPages';

const answer = (html: string) => fetchWithAuth.mockResolvedValue({ text: async () => html });

describe('fetchBlockReasons', () => {
  beforeEach(() => fetchWithAuth.mockReset());

  it("GETs the link the exam list carries, in Czech, and returns IS's sentences", async () => {
    answer(NO_CREDIT_PAGE);
    const reasons = await fetchBlockReasons(
      'https://is.mendelu.cz/auth/student/terminy_seznam.pl?termin=1;studium=2;obdobi=3;zobraz_duvod=1;lang=en'
    );
    expect(fetchWithAuth).toHaveBeenCalledWith(
      'https://is.mendelu.cz/auth/student/terminy_seznam.pl?termin=1;studium=2;obdobi=3;zobraz_duvod=1;lang=cz'
    );
    expect(fetchWithAuth.mock.calls[0]).toHaveLength(1); // a plain GET: no method, no body
    expect(reasons).toEqual([
      'Nemáte udělen úspěšný zápočet, proto se na termín nemůžete přihlásit.',
    ]);
  });

  it('throws on a page without a reason table, so "no reason" is never kept', async () => {
    answer(LOGIN_PAGE);
    await expect(
      fetchBlockReasons('https://is.mendelu.cz/x?zobraz_duvod=1;lang=cz')
    ).rejects.toThrow();
  });
});
