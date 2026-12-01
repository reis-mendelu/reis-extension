import { parseExamData } from '../utils/parsers/exams';
import type { ExamSubject } from '../types/exams';
import { fetchWithAuth } from './client';
import { getUserParams } from '../utils/userParams';
import { logError } from '../utils/reportError';
import { mergeDualLanguageExams } from './mergeDualLanguageExams';
import { examsPageShape } from './examsPageShape';
import { classifyIsPage, notUnderstood } from './isPage';
import { schoolOrigin } from '../utils/school';

/**
 * Result of exam registration/unregistration.
 * Includes success status and optional error message for UI feedback.
 */
export interface ExamActionResult {
  success: boolean;
  error?: string;
}

/**
 * Build exam list URL dynamically using user's studium.
 * Removed hardcoded studium that only worked for one user.
 */
async function getExamListUrl(lang: string = 'cz'): Promise<string> {
  const isLang = lang;
  const params = await getUserParams();
  if (!params?.studium) {
    return `${schoolOrigin()}/auth/student/terminy_seznam.pl?lang=${isLang}`;
  }
  return `${schoolOrigin()}/auth/student/terminy_seznam.pl?studium=${params.studium};lang=${isLang}`;
}

/**
 * Does this page carry `<flag>=1` on a link for THIS term? Both tokens are
 * anchored to the same href: the exam-list page lists every term of every
 * subject, so a bare `includes('odhlasit_ihned=1')` matches an unrelated
 * registered exam, and a bare `termin=${termId}` collides with longer ids
 * (555 vs 5550). Word-bounded id, then the flag within the same href (no quote
 * or space breaking out of it).
 */
function hasTermLink(html: string, termId: string, flag: 'odhlasit_ihned' | 'prihlasit_ihned') {
  const escaped = termId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`termin=${escaped}\\b[^"'\\s]*${flag}=1`).test(html);
}

/**
 * Check if HTML response indicates successful registration: the term's own row
 * now offers "odhlásit". The switch's rollback re-registers the old term through
 * this check, so a loose match tells the student their seat was restored when
 * it was not. Page-wide error strings are deliberately not consulted here — they
 * pick the message when this fails, but cannot undo the student's own row
 * flipping to registered.
 */
function verifyRegistrationSuccess(html: string, termId: string): boolean {
  return hasTermLink(html, termId, 'odhlasit_ihned');
}

/**
 * Check if HTML response indicates successful UN-registration.
 * After a successful unregister, IS Mendelu drops the odhlasit_ihned link for
 * the term (it flips back to a prihlasit_ihned registration link). So success =
 * the unregister link for this term is absent.
 */
function verifyUnregistrationSuccess(html: string, termId: string): boolean {
  return !hasTermLink(html, termId, 'odhlasit_ihned');
}

/**
 * One language's exam list, or a throw — the failure `fetchExamData` hides.
 *
 * A page whose term rows the parser could not read throws too (report 41): its
 * `[]` would otherwise reach the sync as "IS answered, no exams". The throw
 * takes the path an unreachable IS takes (#511), so the cached list stays.
 */
async function fetchExamDataOrThrow(lang: string): Promise<ExamSubject[]> {
  const url = await getExamListUrl(lang);
  const response = await fetchWithAuth(url);
  const html = await response.text();
  const exams = parseExamData(html, lang);
  if (exams.length > 0) return exams;
  const shape = examsPageShape(html);
  if (classifyIsPage(exams, 0, shape).kind === 'unrecognised')
    throw notUnderstood(`exams (${lang})`, shape);
  return exams;
}

export async function fetchExamData(lang: string = 'cz'): Promise<ExamSubject[]> {
  try {
    return await fetchExamDataOrThrow(lang);
  } catch (error) {
    logError('Api.fetchExamData', error, { lang });
    return [];
  }
}

/**
 * Fetch exam data in both Czech and English in parallel and merge them.
 * Enables instant language switching in the UI.
 */
export async function fetchDualLanguageExams(): Promise<ExamSubject[]> {
  const [czResult, enResult] = await Promise.allSettled([
    fetchExamDataOrThrow('cz'),
    fetchExamDataOrThrow('en'),
  ]);
  // Neither language answered: there is no answer to give. Returning [] here
  // told the sync "answered, no exams", and the Exams screen said "Žádné
  // zkoušky" with IS unreachable (Návrhy #26). The caller keeps its cache.
  if (czResult.status === 'rejected' && enResult.status === 'rejected') {
    logError('Api.fetchDualLanguageExams', czResult.reason, { lang: 'cz' });
    logError('Api.fetchDualLanguageExams', enResult.reason, { lang: 'en' });
    throw czResult.reason;
  }
  try {
    const first = czResult.status === 'fulfilled' ? czResult.value : [];
    const enData = enResult.status === 'fulfilled' ? enResult.value : [];
    if (enResult.status === 'rejected')
      logError('Api.fetchExamData', enResult.reason, { lang: 'en' });
    if (czResult.status === 'rejected')
      logError('Api.fetchExamData', czResult.reason, { lang: 'cz' });
    let czData = first;
    // Both calls hit the same page for the same account, so an empty CZ result
    // beside a non-empty EN one means the CZ fetch failed — `fetchExamData`
    // swallows failures into []. That matters beyond a language: sections
    // would carry `nameEn` and no `nameCs`, and `isGroupSignupSection` matches
    // the Czech druh by design, so seminar signup would slip back in.
    //
    // A transient blip is the overwhelmingly likely cause, so buy the Czech
    // half back with one retry rather than guessing IS's English wording.
    if (czData.length === 0 && enData.length > 0) {
      czData = await fetchExamData('cz');
      if (czData.length === 0) {
        // Still nothing. Hand back the English data anyway: on a first load
        // there is no cached Czech data to fall back on, so discarding here
        // would leave the student with no exams and no way to register for a
        // real one — worse than an unfiltered signup row they can ignore.
        logError(
          'Api.fetchDualLanguageExams',
          new Error('CZ fetch failed twice; serving English-only exam data'),
          { enSubjects: enData.length }
        );
      }
    }
    return mergeDualLanguageExams(czData, enData);
  } catch (error) {
    logError('Api.fetchDualLanguageExams', error);
    return fetchExamData('cz'); // Fallback to CZ
  }
}

export async function registerExam(termId: string): Promise<ExamActionResult> {
  try {
    const params = await getUserParams();
    if (!params?.studium) {
      return { success: false, error: 'Chybí údaje o studiu. Zkuste obnovit stránku.' };
    }

    const url = `${schoolOrigin()}/auth/student/terminy_seznam.pl?termin=${termId};studium=${params.studium};obdobi=${params.obdobi};prihlasit_ihned=1;lang=cz`;
    const response = await fetchWithAuth(url);
    const html = await response.text();

    // Verify the registration actually worked
    if (verifyRegistrationSuccess(html, termId)) {
      return { success: true };
    }

    // Check for specific error messages
    if (html.includes('Termín je již plný')) {
      return { success: false, error: 'Termín je již plný.' };
    }
    if (html.includes('nelze přihlásit')) {
      return { success: false, error: 'Na tento termín se nelze přihlásit.' };
    }

    // Generic failure
    return { success: false, error: 'Registrace se nepodařila ověřit. Zkontrolujte v IS.' };
  } catch (error) {
    logError('Api.registerExam', error);
    return { success: false, error: 'Chyba připojení. Zkuste to znovu.' };
  }
}

/**
 * Trigger IS Mendelu's built-in "hlídací pes" (watchdog) for an exam term.
 * The watchdog URL comes from the parser — it's the canonical aktivace=1 link
 * emitted by IS Mendelu in the Operace cell of blocked terms. IS Mendelu then
 * emails the student when the term becomes available.
 *
 * We just GET the URL and let IS do the work; success is signalled by a 2xx
 * HTTP response. The follow-up exam refresh will pick up any state change.
 */
export async function triggerWatchdog(watchdogUrl: string): Promise<ExamActionResult> {
  try {
    const response = await fetchWithAuth(watchdogUrl);
    if (!response.ok) {
      logError('Api.triggerWatchdog', new Error(`HTTP ${response.status}`), { watchdogUrl });
      return { success: false, error: 'Aktivace hlídače se nepodařila.' };
    }
    return { success: true };
  } catch (error) {
    logError('Api.triggerWatchdog', error, { watchdogUrl });
    return { success: false, error: 'Chyba připojení. Zkuste to znovu.' };
  }
}

export async function unregisterExam(termId: string): Promise<ExamActionResult> {
  try {
    const params = await getUserParams();
    if (!params?.studium) {
      return { success: false, error: 'Chybí údaje o studiu. Zkuste obnovit stránku.' };
    }

    const url = `${schoolOrigin()}/auth/student/terminy_seznam.pl?termin=${termId};studium=${params.studium};obdobi=${params.obdobi};odhlasit_ihned=1;lang=cz`;
    const response = await fetchWithAuth(url);
    const html = await response.text();

    if (verifyUnregistrationSuccess(html, termId)) {
      return { success: true };
    }
    return { success: false, error: 'Odhlášení se nepodařilo ověřit. Zkontrolujte v IS.' };
  } catch (error) {
    logError('Api.unregisterExam', error);
    return { success: false, error: 'Chyba připojení. Zkuste to znovu.' };
  }
}
