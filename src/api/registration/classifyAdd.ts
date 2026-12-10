import type { AddAnswer, AddOutcome, RegistrationPage } from './types';

const NOT_YET = /bude jej možné přidat od (\d{2}\.\d{2}\.\d{4} \d{2}:\d{2})/;
const ALREADY = /Předmět je již přidaný/;

/**
 * Reads IS's answer to an add, per subject code (design doc, "How it talks to
 * IS"):
 * - in the arch → done (over the limit is still in the arch, not a failure);
 * - "…bude jej možné přidat od …" → not yet, retry;
 * - "Předmět je již přidaný." → done;
 * - any other red line naming the subject → refused, IS's reason verbatim;
 * - no arch table → signed out;
 * - neither in the arch nor named → not yet (retried; a repeat is harmless
 *   because IS keeps the first insert time).
 */
export function classifyAdd(page: RegistrationPage, codes: string[]): AddAnswer {
  if (page.arch === null) return { kind: 'signedOut' };
  const inArch = new Set(page.arch.map((r) => r.code));
  const outcomes: Record<string, AddOutcome> = {};
  for (const code of codes) {
    if (inArch.has(code)) {
      outcomes[code] = { kind: 'done' };
      continue;
    }
    const line = page.messages.find((m) => m.startsWith(`${code} `));
    if (!line) {
      outcomes[code] = { kind: 'notYet', at: null };
      continue;
    }
    const notYet = NOT_YET.exec(line);
    if (notYet) outcomes[code] = { kind: 'notYet', at: notYet[1]! };
    else if (ALREADY.test(line)) outcomes[code] = { kind: 'done' };
    else {
      const colon = line.indexOf(': ');
      outcomes[code] = { kind: 'refused', reason: colon >= 0 ? line.slice(colon + 2) : line };
    }
  }
  return { kind: 'answer', outcomes };
}
