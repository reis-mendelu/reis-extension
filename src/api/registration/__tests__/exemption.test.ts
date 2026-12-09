import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  classifyExemption,
  isOverLimit,
  parseArchExemptions,
  parseExemptionForm,
} from '../exemption';

// Real IS pages of 9 Dec 2026 (PLA Plavání added over its limit, the žádost form
// opened by GET and nothing sent), cut to IS's form, every person and id made up.
const fixture = (name: string) =>
  readFileSync(resolve(__dirname, '../__fixtures__/zadost', name), 'utf8');

describe('parseArchExemptions (registrace.pl arch, real page)', () => {
  const rows = parseArchExemptions(fixture('arch-over-limit.html'));
  const byCode = (code: string) => rows.find((r) => r.code === code);

  it('reads every arch row, mandatory ones (no remove box) included', () => {
    expect(rows.map((r) => r.code)).toEqual(['EBC-FJP', 'PLA', 'LEZ', 'EBC-ST']);
  });

  it('reads the red row: Nesplněn, the limit reason, and the žádost link', () => {
    expect(byCode('PLA')).toEqual({
      code: 'PLA',
      met: false,
      statusLabel: 'Nesplněn',
      reasons: ['Překročen limit přihlášených.'],
      exemption: {
        kind: 'available',
        href: '/auth/student/zadani_zadosti.pl?id=900973;studium=100001;omez=;lang=cz',
      },
    });
  });

  it('a green row has no žádost and no reason; the fee warnings never count', () => {
    expect(byCode('LEZ')).toEqual({
      code: 'LEZ',
      met: true,
      statusLabel: 'Splněn',
      reasons: [],
      exemption: null,
    });
    expect(byCode('EBC-FJP')?.exemption).toBeNull();
  });

  it('a page without the arch gives no rows', () => {
    expect(parseArchExemptions('<html><body><p>Přihlášení</p></body></html>')).toEqual([]);
  });

  // Synthetic: the real red row with its žádost icon swapped. IS's waiting,
  // approved and rejected icons are not seen yet (help page 8968 names them only
  // by colour), so these pin the reading by title text and that an unknown icon
  // is shown as IS names it rather than crashing.
  const swapped = (sysid: string, title: string, linked: boolean) => {
    const html = fixture('arch-over-limit.html');
    const cell =
      /<a href="zadani_zadosti\.pl[^"]*">(<span[^>]*data-sysid="zadost-nova"[^>]*>[\s\S]*?<\/span>)<\/a>/;
    const icon = `<span class="uf-icon sm" role="img" data-sysid="${sysid}" aria-label="${title}" title="${title}"> </span>`;
    expect(cell.test(html)).toBe(true);
    return parseArchExemptions(
      html.replace(cell, linked ? `<a href="zadost_detail.pl?id=1">${icon}</a>` : icon)
    ).find((r) => r.code === 'PLA')?.exemption;
  };

  it('reads a waiting, an approved and a rejected žádost by its title', () => {
    expect(swapped('zadost-podana', 'Žádost čeká na vyřízení', true)).toEqual({
      kind: 'waiting',
      label: 'Žádost čeká na vyřízení',
      sentOn: null,
    });
    expect(swapped('zadost-x', 'Výjimka udělena', false)).toMatchObject({ kind: 'approved' });
    expect(swapped('zadost-y', 'Žádost zamítnuta', false)).toMatchObject({ kind: 'rejected' });
    expect(swapped('zadost-z', 'Výjimka neudělena', false)).toMatchObject({ kind: 'rejected' });
  });

  it('shows an unknown icon as IS names it', () => {
    expect(swapped('zadost-cosi', 'Něco nového', false)).toEqual({
      kind: 'other',
      label: 'Něco nového',
      sysid: 'zadost-cosi',
    });
  });
});

describe('classifyExemption', () => {
  it('takes the date IS puts in a title, if any', () => {
    expect(classifyExemption('zadost-x', 'Žádost podána 09.12.2026, čeká', null)).toEqual({
      kind: 'waiting',
      label: 'Žádost podána 09.12.2026, čeká',
      sentOn: '09.12.2026',
    });
  });
  it('"waiting for approval" is waiting, not approved', () => {
    for (const label of ['Žádost čeká na schválení', 'Čeká na udělení výjimky', 'Nevyřízeno'])
      expect(classifyExemption('zadost-x', label, null).kind).toBe('waiting');
  });
  it('approved and rejected by their past participles', () => {
    expect(classifyExemption('zadost-x', 'Žádost schválena', null).kind).toBe('approved');
    expect(classifyExemption('zadost-x', 'Výjimka udělena', null).kind).toBe('approved');
    expect(classifyExemption('zadost-x', 'Žádost zamítnuta', null).kind).toBe('rejected');
    expect(classifyExemption('zadost-x', 'Neschváleno', null).kind).toBe('rejected');
  });
});

describe('isOverLimit (decision 1: the button is for the limit case only)', () => {
  const row = { code: 'PLA', met: false, statusLabel: 'Nesplněn', exemption: null };
  it('is the limit case when IS says so', () => {
    expect(isOverLimit({ ...row, reasons: ['Překročen limit přihlášených.'] }, 20, 25)).toBe(true);
  });
  it('is not when IS gives another reason, even over the limit', () => {
    expect(isOverLimit({ ...row, reasons: ['Nesplněné prerekvizity: EBC-ALG.'] }, 20, 25)).toBe(
      false
    );
    expect(
      isOverLimit(
        { ...row, reasons: ['Překročen limit přihlášených.', 'Nesplněné prerekvizity.'] },
        20,
        25
      )
    ).toBe(false);
  });
  it('falls back to the queue when IS lists no reason', () => {
    expect(isOverLimit({ ...row, reasons: [] }, 20, 25)).toBe(true);
    expect(isOverLimit({ ...row, reasons: [] }, 20, 12)).toBe(false);
    expect(isOverLimit({ ...row, reasons: [] }, null, 25)).toBe(false);
  });
  it('a green row is never the limit case', () => {
    expect(isOverLimit({ ...row, met: true, reasons: [] }, 20, 25)).toBe(false);
  });
});

describe('parseExemptionForm (zadani_zadosti.pl, real page)', () => {
  it('reads the hidden fields in IS order, the reason box and the submit', () => {
    expect(parseExemptionForm(fixture('form.html'))).toEqual({
      action: '/auth/student/zadani_zadosti.pl',
      title: 'PLA Plavání',
      hidden: [
        ['lang', 'cz'],
        ['id', '900973'],
        ['zapis', ''],
        ['studium', '100001'],
        ['predane_obdobi', ''],
        ['_pzt_frm', '1'],
      ],
      reasonField: 'oduvodneni',
      submit: ['podat_zadost', 'Podat žádost'],
    });
  });

  it('is null on a page without that form (the registrace form has the same name)', () => {
    expect(parseExemptionForm(fixture('arch-over-limit.html'))).toBeNull();
    expect(parseExemptionForm('<html><body></body></html>')).toBeNull();
  });
});

describe('parseRegistrationPage carries the žádost on each arch row', () => {
  it('the red row has its Stav, reason and link; a green one has none', async () => {
    const { parseRegistrationPage } = await import('../parsePage');
    const arch = parseRegistrationPage(fixture('arch-over-limit.html')).arch ?? [];
    const pla = arch.find((r) => r.code === 'PLA');
    expect(pla).toMatchObject({
      limit: 20,
      rank: 25,
      rowId: '900973',
      met: false,
      reasons: ['Překročen limit přihlášených.'],
      exemption: { kind: 'available' },
    });
    expect(arch.find((r) => r.code === 'LEZ')).toMatchObject({
      met: true,
      reasons: [],
      exemption: null,
    });
  });
});
