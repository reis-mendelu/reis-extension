import { fetchWithAuth, BASE_URL } from './client';
import type {
  SubjectInfo,
  SubjectsData,
  SubjectAttendance,
  AvailablePeriod,
} from '../types/documents';
import { SubjectsDataSchema } from '../schemas/subjectSchema';
import { logError } from '../utils/reportError';
import { parseAttendance } from './attendance';
import { subjectsPageShape, type SubjectsPageShape } from './subjectsPageShape';
import { classifyIsPage, notUnderstood } from './isPage';

const STUDENT_LIST_URL = `${BASE_URL}/auth/student/list.pl`;

export async function fetchSubjects(
  lang: string = 'cz',
  studium?: string
): Promise<SubjectsData | null> {
  try {
    const isLang = lang;
    const url = studium
      ? `${STUDENT_LIST_URL}?lang=${isLang};studium=${studium}`
      : `${STUDENT_LIST_URL}?lang=${isLang}`;

    const response = await fetchWithAuth(url);
    const html = await response.text();
    const subjectsMap = parseSubjectFolders(html);
    const subjectsData = showFullSubjects(subjectsMap, lang);

    const result = SubjectsDataSchema.safeParse(subjectsData);
    if (result.success) {
      return result.data;
    } else {
      return subjectsData;
    }
  } catch (e) {
    logError('Api.fetchSubjects', e, { lang });
    return null;
  }
}

export interface SubjectsFetchResult {
  subjects: SubjectsData;
  attendance: Record<string, SubjectAttendance[]>;
  availablePeriods: AvailablePeriod[];
  /** Counts of what the Czech page offered the parser — for the diagnostic
   *  log when the list comes back short. Optional: tests and callers that
   *  build a result by hand need not invent one. */
  shape?: SubjectsPageShape;
}

function buildListUrl(lang: string, studium?: string, obdobi?: string): string {
  const params = new URLSearchParams();
  params.set('lang', lang);
  if (studium) params.set('studium', studium);
  if (obdobi) params.set('obdobi', obdobi);
  return `${STUDENT_LIST_URL}?${params.toString().replace(/&/g, ';')}`;
}

export function parseAvailablePeriods(html: string): AvailablePeriod[] {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const select = doc.querySelector('select[name="obdobi"]');
  if (!select) return [];
  return Array.from(select.querySelectorAll('option'))
    .map((opt) => ({
      id: opt.getAttribute('value') ?? '',
      label: opt.textContent?.trim() ?? '',
    }))
    .filter((p) => p.id);
}

/**
 * Fetches the subjects of a specific past semester (no periods list).
 * Result is cached in IDB by the caller — this function is pure fetch+parse.
 */
export async function fetchPastSemesterData(
  studium: string,
  obdobi: string
): Promise<SubjectsData | null> {
  try {
    const [czRes, enRes] = await Promise.all([
      fetchWithAuth(buildListUrl('cz', studium, obdobi)),
      fetchWithAuth(buildListUrl('en', studium, obdobi)),
    ]);
    const czHtml = await czRes.text();
    const enHtml = await enRes.text();

    const czMap = parseSubjectFolders(czHtml);
    const enMap = parseSubjectFolders(enHtml);

    const merged: Record<string, SubjectInfo> = {};
    for (const [fullName, data] of Object.entries(czMap)) {
      const code = extractSubjectCode(fullName);
      const name = extractCleanName(fullName);
      merged[code] = {
        displayName: name,
        fullName,
        nameCs: name,
        subjectCode: code,
        subjectId: data.subjectId,
        folderUrl: data.folderUrl,
        fetchedAt: new Date().toISOString(),
        hasPrubezne: data.hasPrubezne,
        hasTest: data.hasTest,
        autoHref: data.autoHref,
      };
    }
    for (const [fullName] of Object.entries(enMap)) {
      const code = extractSubjectCode(fullName);
      if (merged[code]) merged[code].nameEn = extractCleanName(fullName);
    }

    return {
      version: 1,
      lastUpdated: new Date().toISOString(),
      data: merged,
    };
  } catch (e) {
    logError('Api.fetchPastSemesterData', e);
    return null;
  }
}

/**
 * Fetches subjects in both Czech and English and merges them.
 */
export async function fetchDualLanguageSubjects(
  studium?: string,
  obdobi?: string,
  /** Told when IS answered with a page reIS cannot read (not the login form). */
  onUnreadable?: () => void
): Promise<SubjectsFetchResult | null> {
  try {
    const czUrl = buildListUrl('cz', studium, obdobi);
    const enUrl = buildListUrl('en', studium, obdobi);

    // Fetch both in parallel; fetch without obdobi separately to get the period picker dropdown
    const periodsUrl = buildListUrl('cz', studium);
    const periodsPromise = obdobi
      ? fetchWithAuth(periodsUrl).catch(() => null)
      : Promise.resolve(null);

    const [czRes, enRes, periodsRes] = await Promise.all([
      fetchWithAuth(czUrl),
      fetchWithAuth(enUrl),
      periodsPromise,
    ]);

    const czHtml = await czRes.text();
    const attendance = parseAttendance(czHtml);
    const enHtml = await enRes.text();
    const periodsHtml = periodsRes ? await periodsRes.text() : czHtml;

    const czMap = parseSubjectFolders(czHtml);
    const enMap = parseSubjectFolders(enHtml);

    const merged: Record<string, SubjectInfo> = {};

    // Process CZ as base
    for (const [fullName, data] of Object.entries(czMap)) {
      const code = extractSubjectCode(fullName);
      const name = extractCleanName(fullName);

      merged[code] = {
        displayName: name,
        fullName,
        nameCs: name,
        subjectCode: code,
        subjectId: data.subjectId,
        folderUrl: data.folderUrl,
        fetchedAt: new Date().toISOString(),
        hasPrubezne: data.hasPrubezne,
        hasTest: data.hasTest,
        autoHref: data.autoHref,
      };
    }

    // Merge EN names
    for (const [fullName] of Object.entries(enMap)) {
      const code = extractSubjectCode(fullName);
      if (merged[code]) {
        merged[code].nameEn = extractCleanName(fullName);
      }
    }

    // `{ data: {} }` is truthy, so a page this parser could not read used to be
    // stored as "no subjects" over the real list (reports 30, 41, 42). Such a
    // page is a failed read: null keeps the cache, as a failed fetch does.
    const shape = subjectsPageShape(czHtml);
    if (classifyIsPage(merged, Object.keys(merged).length, shape).kind === 'unrecognised') {
      logError('Api.fetchDualLanguageSubjects', notUnderstood('subjects', shape));
      if (!shape.loginForm) onUnreadable?.();
      return null;
    }

    const subjectsData: SubjectsData = {
      version: 1,
      lastUpdated: new Date().toISOString(),
      data: merged,
    };

    const result = SubjectsDataSchema.safeParse(subjectsData);
    const availablePeriods = parseAvailablePeriods(periodsHtml);
    return {
      subjects: result.success ? result.data : subjectsData,
      attendance,
      availablePeriods,
      shape,
    };
  } catch (e) {
    logError('Api.fetchDualLanguageSubjects', e);
    return null;
  }
}

interface SubjectLinkData {
  folderUrl: string;
  subjectId?: string;
  hasPrubezne?: boolean;
  hasTest?: boolean;
  autoHref?: string | null;
}

function parseSubjectFolders(htmlString: string): Record<string, SubjectLinkData> {
  const subjectMap: Record<string, SubjectLinkData> = {};
  const parser = new DOMParser();
  const doc = parser.parseFromString(htmlString, 'text/html');

  const table = doc.querySelector('#tmtab_1');
  if (!table) return subjectMap;

  const subjectRows = table.querySelectorAll('tr.uis-hl-table');
  subjectRows.forEach((row) => {
    const subjectLinkElement = row.querySelector('a[href*="/auth/katalog/syllabus.pl"]');
    const folderLinkElement = row.querySelector('a[href*="../dok_server/slozka.pl"]');

    if (subjectLinkElement && folderLinkElement) {
      const subjectName = subjectLinkElement.textContent?.trim() || '';
      const relativeUrl = folderLinkElement.getAttribute('href') || '';
      const cleanUrl = relativeUrl.replace('../', '');
      const absoluteUrl = new URL(cleanUrl, `${BASE_URL}/auth/`).href;

      const syllabusHref = subjectLinkElement.getAttribute('href') || '';
      const idMatch = syllabusHref.match(/[?&;]predmet=(\d+)/);
      const subjectId = idMatch ? idMatch[1] : undefined;

      const hasPrubezne = !!row.querySelector('td[title="Průběžné hodnocení"] a');
      const hasTest = !!row.querySelector('td[title^="Výsledky"] a');
      const autoAnchor = row.querySelector('td[title="Automatické hodnocení"] a');
      const rawAutoHref = autoAnchor ? (autoAnchor.getAttribute('href') ?? null) : null;
      let autoHref: string | null = null;
      if (rawAutoHref) {
        try {
          autoHref =
            rawAutoHref.startsWith('http://') || rawAutoHref.startsWith('https://')
              ? rawAutoHref
              : new URL(rawAutoHref, `${BASE_URL}/auth/`).href;
        } catch {
          autoHref = null;
        }
        if (autoHref && !autoHref.startsWith('https://') && !autoHref.startsWith('http://'))
          autoHref = null;
      }

      subjectMap[subjectName] = {
        folderUrl: absoluteUrl,
        subjectId,
        hasPrubezne,
        hasTest,
        autoHref,
      };
    }
  });
  return subjectMap;
}

function extractSubjectCode(subjectName: string): string {
  return subjectName.split(' ')[0];
}

function extractCleanName(fullName: string): string {
  const code = extractSubjectCode(fullName);
  // Remove code at start and trailing info in brackets
  return fullName
    .replace(code, '')
    .replace(/\s*\([^)]+\)\s*$/, '')
    .trim();
}

function showFullSubjects(
  subjectsObject: Record<string, SubjectLinkData>,
  lang: string
): SubjectsData {
  const enrichedSubjects: Record<string, SubjectInfo> = {};
  for (const [fullName, data] of Object.entries(subjectsObject)) {
    const subjectCode = extractSubjectCode(fullName);
    const name = extractCleanName(fullName);

    enrichedSubjects[subjectCode] = {
      displayName: name,
      fullName,
      nameCs: lang === 'cz' ? name : undefined,
      nameEn: lang === 'en' ? name : undefined,
      subjectCode,
      subjectId: data.subjectId,
      folderUrl: data.folderUrl,
      fetchedAt: new Date().toISOString(),
    };
  }
  return {
    version: 1,
    lastUpdated: new Date().toISOString(),
    data: enrichedSubjects,
  };
}
