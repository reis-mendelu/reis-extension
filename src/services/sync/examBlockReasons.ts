import { fetchBlockReasons } from '../../api/examBlockReason';
import { logError } from '../../utils/reportError';
import { blockReasonsOutdated } from '../../utils/exams/blockReasons';
import { loadStoredReasons, saveStoredReasons } from './blockReasonStore';
import type { ExamSubject, ExamTerm } from '../../types/exams';

/**
 * Attach IS's "Zobrazit důvod" sentences to every term the student cannot sign
 * up for, so the exam screens can say why (utils/exams/blockReasons) without
 * the student opening IS, offline too: the sentences are stored with the exams.
 *
 * Runs where the other exam enrichment runs (content script / app sync, beside
 * services/sync/examDurations), never in fetchDualLanguageExams: reIS for
 * Claude's `mendelu_exams` and the switch's fresh read stay one request.
 *
 * Load on IS: one GET per such term, three at a time, inside one budget; a
 * reason is kept for 24 h by term id, so a sync asks only terms without a
 * fresh one, kept on the device across reloads (blockReasonStore). A failed read is not kept: the term shows IS's link, as before,
 * and the next sync asks again.
 */

const MAX_CONCURRENT = 3;
export const BLOCK_REASON_TTL_MS = 24 * 3_600_000;
/** Same bound as examDurations, for the same reason: fetchWithAuth has no timeout. */
export const BLOCK_REASON_BUDGET_MS = 20_000;

interface Reasons {
  reasons: string[];
  at: number;
}

/** A term IS shows a reason link for and offers no sign-up. */
const wantsReason = (t: ExamTerm) => !!t.blockReasonUrl && !t.canRegisterNow;

const fresh = (r: Reasons | undefined, nowMs: number): r is Reasons =>
  !!r?.reasons?.length && typeof r.at === 'number' && nowMs - r.at < BLOCK_REASON_TTL_MS;

/** What the device remembers: its stored copy, then the last list the sync holds. */
function cachedReasons(
  exams: ExamSubject[],
  stored: Record<string, Reasons>,
  nowMs: number
): Map<string, Reasons> {
  const map = new Map<string, Reasons>();
  for (const [id, r] of Object.entries(stored)) if (fresh(r, nowMs)) map.set(id, r);
  for (const subject of exams)
    for (const section of subject.sections)
      for (const t of section.terms)
        if (
          t.blockReasons?.length &&
          t.blockReasonsAt &&
          nowMs - t.blockReasonsAt < BLOCK_REASON_TTL_MS
        )
          map.set(t.id, { reasons: t.blockReasons, at: t.blockReasonsAt });
  return map;
}

/** termId → reasons, for every term that wants one and has one (cached or read now). */
export async function resolveBlockReasons(
  exams: ExamSubject[],
  cachedExams: ExamSubject[],
  nowMs: number = Date.now()
): Promise<Map<string, Reasons>> {
  const known = cachedReasons(cachedExams, await loadStoredReasons(), nowMs);
  const resolved = new Map<string, Reasons>();
  const pending: ExamTerm[] = [];
  for (const subject of exams)
    for (const section of subject.sections)
      for (const t of section.terms) {
        if (!wantsReason(t) || resolved.has(t.id) || pending.some((p) => p.id === t.id)) continue;
        const hit = known.get(t.id);
        if (hit && !blockReasonsOutdated(t, hit.reasons, new Date(nowMs))) resolved.set(t.id, hit);
        else pending.push(t);
      }

  let stopped = false;
  let cursor = 0;
  const worker = async () => {
    while (!stopped && cursor < pending.length) {
      const t = pending[cursor++];
      if (!t?.blockReasonUrl) continue;
      try {
        resolved.set(t.id, { reasons: await fetchBlockReasons(t.blockReasonUrl), at: nowMs });
      } catch (e) {
        logError('Sync.resolveBlockReasons', e, { terminId: t.id });
      }
    }
  };
  let timer: ReturnType<typeof setTimeout> | undefined;
  await Promise.race([
    Promise.all(Array.from({ length: Math.min(MAX_CONCURRENT, pending.length) }, worker)),
    new Promise<void>((resolve) => {
      timer = setTimeout(resolve, BLOCK_REASON_BUDGET_MS);
    }),
  ]);
  clearTimeout(timer);
  stopped = true;
  // Only the terms still wanting one: a term that opened or went away drops out.
  await saveStoredReasons(Object.fromEntries(resolved));
  return resolved;
}

/** A copy of `exams` with each wanting term's reasons on it, and none on any other. */
export function applyBlockReasons(
  exams: ExamSubject[],
  resolved: Map<string, Reasons>
): ExamSubject[] {
  return exams.map((subject) => ({
    ...subject,
    sections: subject.sections.map((section) => ({
      ...section,
      terms: section.terms.map((t) => {
        const { blockReasons: _r, blockReasonsAt: _a, ...rest } = t;
        const hit = wantsReason(t) ? resolved.get(t.id) : undefined;
        return hit ? { ...rest, blockReasons: hit.reasons, blockReasonsAt: hit.at } : rest;
      }),
    })),
  }));
}

export async function enrichExamsWithBlockReasons(
  exams: ExamSubject[],
  cachedExams: ExamSubject[],
  nowMs: number = Date.now()
): Promise<ExamSubject[]> {
  return applyBlockReasons(exams, await resolveBlockReasons(exams, cachedExams, nowMs));
}
