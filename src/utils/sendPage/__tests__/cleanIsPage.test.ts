import { describe, it, expect } from 'vitest';
import { cleanIsPage, type PageOwner } from '../cleanIsPage';

// Made-up people only (CLAUDE.md: fixtures carry no real people).
const OWNER: PageOwner = {
  fullName: 'Bc. Jana Testovací',
  studentId: '654321',
  username: 'xtestova',
  email: 'xtestova@mendelu.cz',
  studium: '123456',
  obdobi: '987',
};

const page = (body: string, head = '') =>
  `<!DOCTYPE html><html><head><title>Rozvrh</title>${head}</head><body>${body}</body></html>`;

describe('cleanIsPage', () => {
  it('removes scripts, styles, hidden inputs and inline handlers', () => {
    const { html } = cleanIsPage(
      page(
        `<script>var s="x";</script><noscript>n</noscript><form><input type="hidden" name="sid" value="abc"><input type="text" name="q" value="ok"></form><a href="#" onclick="go()">x</a>`,
        `<style>.a{}</style><link rel="stylesheet" href="/uisbox.css"><meta http-equiv="refresh" content="0">`
      ),
      OWNER
    );
    expect(html).not.toMatch(/<script|<style|<noscript|<link|http-equiv|type="hidden"|onclick/i);
    expect(html).toContain('name="q"');
  });

  it('keeps structure, classes, headers, subjects, credits and grades', () => {
    const { html } = cleanIsPage(
      page(
        `<table id="tmtab_1" class="data"><thead><tr><th>Předmět</th><th>Kredity</th><th>Hodnocení</th></tr></thead><tbody><tr class="uis-hl-table"><td>EBC-ALG Algoritmizace</td><td>6</td><td>A</td></tr></tbody></table>`
      ),
      OWNER
    );
    expect(html).toContain('<table id="tmtab_1" class="data">');
    expect(html).toContain('<th>Předmět</th><th>Kredity</th><th>Hodnocení</th>');
    expect(html).toContain('<td>EBC-ALG Algoritmizace</td><td>6</td><td>A</td>');
  });

  it("replaces the student's name, number, login and e-mail wherever they appear", () => {
    const { html, removed } = cleanIsPage(
      page(
        `<div class="prihlasen">Přihlášen: Bc. Jana Testovací</div><p>Testovací Jana (654321)</p><span title="xtestova">Login: xtestova</span><a href="mailto:xtestova@mendelu.cz">xtestova@mendelu.cz</a><p>Testovací</p>`
      ),
      OWNER
    );
    for (const s of ['Jana', 'Testovací', '654321', 'xtestova']) expect(html).not.toContain(s);
    expect(removed).toMatchObject({ name: true, studentId: true, login: true, email: true });
  });

  it('finds the name where IS separates its parts with non-breaking spaces', () => {
    const { html } = cleanIsPage(
      page(
        `<td>Jana\u00a0Testovací</td><a href="/auth/lide/clovek.pl?id=5">Karel Zkušební</a><td>Karel\u00a0Zkušební</td>`
      ),
      OWNER
    );
    expect(html).not.toMatch(/Testovací|Zkušební/);
  });

  it('keeps ordinary parameters whose names merely contain a token word', () => {
    const { html } = cleanIsPage(page(`<a href="/x.pl?design=1;keyword=abc;lang=cz">x</a>`), OWNER);
    expect(html).toContain('design=1;keyword=abc;lang=cz');
  });

  it('scrubs studium= and obdobi= ids and token-like parameters from links', () => {
    const { html, removed } = cleanIsPage(
      page(
        `<a href="/auth/student/rozvrh.pl?studium=123456;obdobi=987;lang=cz">r</a><a href="/auth/x.pl?predmet=150000;token=a8F3kd92LmQ0zXv7Tw1p;lang=cz">p</a><form action="/auth/y.pl?sid=Zk3j9QwE7rT2yU8iO1pA"></form><select name="studium"><option value="123456">Studium</option></select>`
      ),
      OWNER
    );
    expect(html).not.toMatch(/123456|987|a8F3kd92|Zk3j9QwE|token=|sid=/);
    expect(html).toContain('studium=0;obdobi=0;lang=cz');
    expect(html).toContain('predmet=150000');
    expect(removed.studyIds).toBe(true);
  });

  it('blanks the date of birth and other dates in the personal-data block, by label', () => {
    const { html, removed } = cleanIsPage(
      page(
        `<table><tr><td>Jméno</td><td>Jana Testovací</td></tr><tr><td>Datum narození:</td><td>1. 2. 2003</td></tr><tr><td>Rodné číslo</td><td>035201/1234</td></tr><tr><td>Platnost průkazu</td><td>31.08.2027</td></tr><tr><td>Fakulta</td><td>PEF</td></tr></table><table><tr><td>Zkouška</td><td>12.01.2027</td></tr></table>`
      ),
      OWNER
    );
    expect(html).not.toMatch(/1\. 2\. 2003|035201|31\.08\.2027/);
    expect(html).toContain('<td>Fakulta</td><td>PEF</td>');
    // A date outside the personal-data block is an exam date, not the student's.
    expect(html).toContain('12.01.2027');
    expect(removed.birthDate).toBe(true);
  });

  it('scrubs study ids nested in a back-link value', () => {
    const { html } = cleanIsPage(
      page(
        `<a href="/x.pl?zpet=/auth/student/spoluzaci.pl?studium=123456,obdobi=987,predmet=5;lang=cz">x</a>`
      ),
      OWNER
    );
    expect(html).not.toMatch(/123456|987/);
    expect(html).toContain('predmet=5');
  });

  it('and in URL-encoded back-links', () => {
    const { html } = cleanIsPage(
      page(`<a href="/x.pl?zpet=%2Fauth%2Fy.pl%3Fstudium%3D123456%26obdobi%3D987;lang=cz">x</a>`),
      OWNER
    );
    expect(html).not.toMatch(/123456|987/);
  });

  it("a teacher whose name contains the student's is another person, replaced as whole words", () => {
    const { html, removed } = cleanIsPage(
      page(
        `<a href="/auth/lide/clovek.pl?id=7">Jana Testovacíová</a><p>Testovacíová Jana, JANA TESTOVACÍOVÁ</p><p>Janáček</p>`
      ),
      OWNER
    );
    expect(removed.people).toBe(1);
    expect(html).not.toMatch(/Testovacíová|TESTOVACÍOVÁ/i);
    expect(html).toContain('Janáček');
  });

  it('blanks a birth number by its label even with no date-of-birth row', () => {
    const { html } = cleanIsPage(
      page(`<table><tr><td>Rodné číslo</td><td>035201/1234</td></tr></table>`),
      OWNER
    );
    expect(html).not.toContain('035201');
  });

  it('drops a base64-looking token whatever its parameter is called', () => {
    const { html } = cleanIsPage(
      page(`<a href="/x.pl?q=Zk3j9QwE7rT2/yU8iO1pA+==;lang=cz">x</a>`),
      OWNER
    );
    expect(html).not.toContain('Zk3j9');
    expect(html).toContain('lang=cz');
  });

  it('blanks an English "Date of birth" row too', () => {
    const { html } = cleanIsPage(
      page(`<table><tr><th>Date of birth</th><td>2003-02-01</td></tr></table>`),
      OWNER
    );
    expect(html).not.toContain('2003-02-01');
  });

  it('turns every person link and its name into Osoba 1, Osoba 2, …', () => {
    const { html, removed } = cleanIsPage(
      page(
        `<a href="/auth/lide/clovek.pl?id=100001;lang=cz">Ing. Karel Zkušební, Ph.D.</a><a href="/auth/lide/osoba.pl?id=100002">doc. Eva Vymyšlená</a><a href="/auth/lide/clovek.pl?id=100001;lang=cz">Ing. Karel Zkušební, Ph.D.</a><p>Garant: Ing. Karel Zkušební, Ph.D.</p>`
      ),
      OWNER
    );
    expect(html).not.toMatch(/Karel|Zkušební|Eva|Vymyšlená|100001|100002/);
    expect(html).toContain('clovek.pl?id=1;lang=cz">Osoba 1</a>');
    expect(html).toContain('osoba.pl?id=2">Osoba 2</a>');
    expect(html).toContain('Garant: Osoba 1');
    expect(removed.people).toBe(2);
  });

  it("counts the student's own person link as the student's name, not another person", () => {
    const { html, removed } = cleanIsPage(
      page(`<a href="/auth/lide/clovek.pl?id=100009">Bc. Jana Testovací</a>`),
      OWNER
    );
    expect(html).not.toContain('Testovací');
    expect(removed.people).toBe(0);
    expect(removed.name).toBe(true);
  });

  it('replaces remaining e-mail addresses and phone numbers by pattern', () => {
    const { html, removed } = cleanIsPage(
      page(
        `<p>Kontakt: studijni@example.cz, tel. +420 545 135 000 nebo 777123456</p><a href="mailto:studijni@example.cz">napsat</a>`
      ),
      OWNER
    );
    expect(html).not.toMatch(/studijni@|545 135 000|777123456/);
    expect(removed.contacts).toBe(3);
  });

  it('leaves a page with nothing personal as it was, and says nothing was removed', () => {
    const { html, removed } = cleanIsPage(page(`<h1>Rozvrh</h1><p>Žádné hodiny.</p>`), OWNER);
    expect(html).toContain('<h1>Rozvrh</h1><p>Žádné hodiny.</p>');
    expect(removed).toEqual({
      name: false,
      studentId: false,
      login: false,
      email: false,
      studyIds: false,
      birthDate: false,
      people: 0,
      contacts: 0,
    });
  });

  it('copes with stored params that lack a field (an older build wrote them)', () => {
    const partial = { studium: '1', obdobi: '2' } as unknown as PageOwner;
    expect(() => cleanIsPage(page(`<p>x</p>`), partial)).not.toThrow();
  });

  it('works without an owner (identity not yet known): the patterns still apply', () => {
    const { html } = cleanIsPage(page(`<p>x@example.cz</p>`), null);
    expect(html).not.toContain('x@example.cz');
  });
});
