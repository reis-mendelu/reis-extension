import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { openExemptionForm, sendExemption } from '../exemptionWrite';
import { parseExemptionForm, type ExemptionForm } from '../exemption';
import * as client from '../../client';

vi.mock('../../client');

// Never a live send: a real žádost e-mails a real teacher. These pin the wire.
const formHtml = readFileSync(resolve(__dirname, '../__fixtures__/zadost/form.html'), 'utf8');
const form = parseExemptionForm(formHtml) as ExemptionForm;
const HREF = '/auth/student/zadani_zadosti.pl?id=900973;studium=100001;omez=;lang=cz';

const call = (i = -1) => vi.mocked(client.fetchWithAuth).mock.calls.at(i);
const body = () => [...new URLSearchParams(String(call()?.[1]?.body))];

describe('openExemptionForm', () => {
  beforeEach(() => {
    vi.mocked(client.fetchWithAuth).mockReset();
    vi.mocked(client.fetchWithAuth).mockResolvedValue(new Response(formHtml));
  });

  it('GETs the link IS put in the arch row and reads the form', async () => {
    expect(await openExemptionForm(HREF)).toEqual(form);
    expect(call()?.[0]).toBe(`https://is.mendelu.cz${HREF}`);
    expect(call()?.[1]?.method).toBe('GET');
  });

  it('refuses any link that is not IS’s žádost page, without a request', async () => {
    expect(await openExemptionForm('/auth/student/registrace.pl?studium=1')).toBeNull();
    expect(
      await openExemptionForm('https://example.com/auth/student/zadani_zadosti.pl?id=1')
    ).toBeNull();
    expect(client.fetchWithAuth).not.toHaveBeenCalled();
  });

  it('is null when IS answers without the form', async () => {
    vi.mocked(client.fetchWithAuth).mockResolvedValue(new Response('<html><body></body></html>'));
    expect(await openExemptionForm(HREF)).toBeNull();
  });

  it('is null, not a throw, when the request fails', async () => {
    vi.mocked(client.fetchWithAuth).mockRejectedValue(new Error('Authentication required'));
    expect(await openExemptionForm(HREF)).toBeNull();
  });
});

describe('sendExemption', () => {
  beforeEach(() => {
    vi.mocked(client.fetchWithAuth).mockReset();
    vi.mocked(client.fetchWithAuth).mockResolvedValue(new Response('<html><body>ok</body></html>'));
  });

  it('POSTs exactly the form IS gave: its hidden fields, the reason, the submit', async () => {
    expect(await sendExemption(form, '  Potřebuji plavání kvůli zdravotnímu omezení.  ')).toEqual({
      kind: 'unconfirmed',
    });
    expect(call()?.[0]).toBe('https://is.mendelu.cz/auth/student/zadani_zadosti.pl');
    expect(call()?.[1]?.method).toBe('POST');
    expect(body()).toEqual([
      ['lang', 'cz'],
      ['id', '900973'],
      ['zapis', ''],
      ['studium', '100001'],
      ['predane_obdobi', ''],
      ['_pzt_frm', '1'],
      ['oduvodneni', 'Potřebuji plavání kvůli zdravotnímu omezení.'],
      ['podat_zadost', 'Podat žádost'],
    ]);
  });

  it('sends nothing without a reason', async () => {
    expect(await sendExemption(form, '   \n ')).toEqual({ kind: 'emptyReason' });
    expect(client.fetchWithAuth).not.toHaveBeenCalled();
  });

  it('says it is not confirmed when IS hands the form back', async () => {
    const again = formHtml.replace(
      '<form method="post"',
      '<div class="uis_msg error"><div class="text">Odůvodnění je příliš krátké.</div></div><form method="post"'
    );
    vi.mocked(client.fetchWithAuth).mockResolvedValue(new Response(again));
    expect(await sendExemption(form, 'x')).toEqual({
      kind: 'notConfirmed',
      message: 'Odůvodnění je příliš krátké.',
    });
  });

  it('reports a failed request instead of throwing', async () => {
    vi.mocked(client.fetchWithAuth).mockRejectedValue(new Error('Request failed with status 500'));
    expect(await sendExemption(form, 'x')).toEqual({ kind: 'failed' });
  });
});
