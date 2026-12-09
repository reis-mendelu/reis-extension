import { describe, expect, it, vi, beforeEach } from 'vitest';
import { addToArch, removeFromArch } from '../registrationWrite';
import { searchRegistration } from '../registration';
import * as client from '../../client';

vi.mock('../../client');

const ctx = { studium: '100001', predaneObdobi: '829' };

function lastBody(): string[][] {
  const init = vi.mocked(client.fetchWithAuth).mock.calls.at(-1)?.[1];
  return [...new URLSearchParams(String(init?.body))];
}

describe('registration POSTs', () => {
  beforeEach(() => {
    vi.mocked(client.fetchWithAuth).mockResolvedValue(new Response('<html></html>'));
  });

  it('add: only the minimal fields, lang=cz, every pick in one POST', async () => {
    await addToArch(ctx, ['167349:5', '169301']);
    expect(lastBody()).toEqual([
      ['lang', 'cz'],
      ['_pzu', '1'],
      ['studium', '100001'],
      ['predane_obdobi', '829'],
      ['_predm_pridat', '167349:5'],
      ['_predm_pridat', '169301'],
      ['_pridat_oznacene', 'Přidat označené předměty'],
    ]);
  });

  it('never sends the pre-checked unfinished-subject box', async () => {
    await addToArch(ctx, ['169301']);
    expect(lastBody().map(([k]) => k)).not.toContain('_predm_neuk_pridat');
  });

  it('remove: arch row ids and the remove button', async () => {
    await removeFromArch(ctx, ['3262272']);
    expect(lastBody().slice(4)).toEqual([
      ['_mazane_predmety', '3262272'],
      ['_odebrat_predmety', 'Odebrat označené předměty'],
    ]);
  });

  it('search covers every faculty', async () => {
    await searchRegistration(ctx, 'plavání');
    expect(lastBody().slice(4)).toEqual([
      ['_predm_vzorek', 'plavání'],
      ['_predm_dohledat', 'Dohledat'],
      ['_mezifakultni_zapis', '1'],
    ]);
  });
});
