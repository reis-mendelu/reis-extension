import type { UserParams } from '../userParams';
import { cleanLinks, cleanPeople, cleanPersonalBlock, removeNoise } from './cleanParts';
import { escapeRegExp, replaceEverywhere, wholeNumber, wholeWord, wholeWords } from './cleanText';

/**
 * Who the page belongs to. With null only the e-mail and phone patterns run, which is
 * why preparePage refuses to send without a name and a student number.
 */
export type PageOwner = Pick<
  UserParams,
  'fullName' | 'studentId' | 'username' | 'studium' | 'obdobi'
> &
  Pick<Partial<UserParams>, 'email'>;

/** What the cleaning found and replaced, for the consent text. */
export interface Removed {
  name: boolean;
  studentId: boolean;
  login: boolean;
  email: boolean;
  /** studium= / obdobi= ids in links and the study switcher. */
  studyIds: boolean;
  /** The date of birth and the other private rows of the personal-data block. */
  birthDate: boolean;
  /** Other people: distinct person links. */
  people: number;
  /** Distinct e-mail addresses and phone numbers that were not the student's. */
  contacts: number;
}

export interface CleanedPage {
  html: string;
  removed: Removed;
}

const EMAIL = /[\w.%+-]+@[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}/gi;
// A Czech or Slovak number: nine digits, spaced in threes or not, optional +4xx.
const PHONE = /(^|[^\d+])((?:\+\d{3}[\s\u00a0]?)?\d{3}[\s\u00a0]?\d{3}[\s\u00a0]?\d{3})(?!\d)/g;

/** The name without titles ("Bc.", "Ph.D.") or anything after a comma. */
function nameCore(fullName: string | undefined): string[] {
  return ((fullName ?? '').split(',')[0] ?? '').split(/\s+/).filter((w) => w && !w.endsWith('.'));
}

/**
 * Cleans one IS page on the device before a student may send it (UIS spec §5.3).
 * Pure apart from the DOMParser it uses: same input, same output, nothing sent.
 *
 * Removes scripts, styles, hidden inputs, comments and token-like link
 * parameters; replaces the student's name, number, login and e-mail; scrubs the
 * study and period ids; blanks the personal-data block's private rows; turns
 * people into "Osoba N"; and replaces any remaining e-mail or phone by pattern.
 * Structure, classes, headers, subjects, credits and grades stay.
 *
 * It cannot catch free text (a thesis title, a teacher's note): the consent
 * screen says so, and the student sees the cleaned page before sending.
 */
export function cleanIsPage(raw: string, owner: PageOwner | null): CleanedPage {
  const doc = new DOMParser().parseFromString(raw, 'text/html');
  const removed: Removed = {
    name: false,
    studentId: false,
    login: false,
    email: false,
    studyIds: false,
    birthDate: false,
    people: 0,
    contacts: 0,
  };

  removeNoise(doc);
  removed.birthDate = cleanPersonalBlock(doc);

  const core = owner ? nameCore(owner.fullName) : [];
  // Whole words: a teacher "Jana Nováková" is not the student "Jana Novák".
  const isOwner = (name: string) => {
    const words = new Set(name.toLowerCase().split(/[\s,]+/));
    return core.length > 0 && core.every((w) => words.has(w.toLowerCase()));
  };
  const { names, ownerSeen } = cleanPeople(doc, isOwner);
  removed.people = new Set(names.values()).size;
  removed.name = ownerSeen;
  removed.studyIds = cleanLinks(doc);

  // Longest first, so "Ing. Karel Zkušební, Ph.D." goes before a shorter form.
  for (const [name, label] of [...names].sort((a, b) => b[0].length - a[0].length)) {
    // Whole words, any case: "Novák" is not the inside of "Nováková". Also
    // surname first, as IS lists people ("Zkušební Karel"), titles aside.
    replaceEverywhere(doc, { pattern: wholeWords(name.split(' ')), prefixed: true, to: label });
    const bare = nameCore(name);
    if (bare.length > 1) {
      const reversed = [...bare].reverse();
      replaceEverywhere(doc, { pattern: wholeWords(reversed), prefixed: true, to: label });
      replaceEverywhere(doc, { pattern: wholeWords(bare), prefixed: true, to: label });
    }
  }

  if (owner) {
    if (owner.email) {
      const hits = replaceEverywhere(doc, {
        pattern: new RegExp(escapeRegExp(owner.email), 'gi'),
        to: '[email]',
      });
      removed.email = hits.size > 0;
    }
    // Params stored by an older build can lack a field: each is optional here.
    const full = (owner.fullName ?? '').trim().split(/\s+/).filter(Boolean);
    const variants = new Set([full, core, [...core].reverse()]);
    const surname = core[core.length - 1];
    if (surname && surname.length >= 4) variants.add([surname]);
    const longestFirst = [...variants]
      .filter((words) => words.length > 0)
      .sort((a, b) => b.join(' ').length - a.join(' ').length);
    for (const words of longestFirst) {
      const hits = replaceEverywhere(doc, {
        pattern: wholeWords(words),
        prefixed: true,
        to: 'Student',
      });
      if (hits.size) removed.name = true;
    }
    if (owner.studentId) {
      const hits = replaceEverywhere(doc, {
        pattern: wholeNumber(owner.studentId),
        prefixed: true,
        to: '000000',
      });
      removed.studentId = hits.size > 0;
    }
    if (owner.username) {
      const hits = replaceEverywhere(doc, {
        pattern: wholeWord(owner.username),
        prefixed: true,
        to: 'xstudent',
      });
      removed.login = hits.size > 0;
    }
  }

  const emails = replaceEverywhere(doc, { pattern: EMAIL, to: '[email]' });
  const phones = replaceEverywhere(
    doc,
    { pattern: PHONE, prefixed: true, to: '[tel]' },
    {
      textOnly: true,
    }
  );
  for (const a of Array.from(doc.querySelectorAll('a[href^="tel:" i]'))) {
    phones.add(a.getAttribute('href') ?? '');
    a.setAttribute('href', 'tel:[tel]');
  }
  removed.contacts = emails.size + phones.size;

  return { html: `<!DOCTYPE html>\n${doc.documentElement.outerHTML}`, removed };
}
