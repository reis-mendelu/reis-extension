import addHtml from '../src/api/registration/__fixtures__/add-mixed.html?raw';
import { parseRegistrationPage } from '../src/api/registration/parsePage';
import type { ArchRow, RegistrationPage } from '../src/api/registration/types';
import type { RegPick } from '../src/store/slices/registration/registrationTypes';
import { useAppStore } from '../src/store/useAppStore';

/**
 * Odeslání and V pořadí on the dev webapp (mockup P3a–P4b), from the
 * anonymised fixture page plus rows made up here (catalogue names, no people).
 * `?registration=`:
 * - `sending`: a send under way, one subject already in IS (P3a);
 * - `result`: the send done, one over its limit, one refused (P3b);
 * - `unsent`: the 5 s ran out (P3d);
 * - `queue`: everything in IS, one žádost waiting on the garant (P4a);
 * - `queue-rejected`: the same žádost turned down (P4b).
 * `zadost-sheet` (registrationExemptionSeed.ts) is the žádost sheet (P3c).
 */
export const PHASE_MODES = ['sending', 'result', 'unsent', 'queue', 'queue-rejected'];

const added = parseRegistrationPage(addHtml);
const mk = (code: string, name: string, patch: Partial<ArchRow> = {}): ArchRow => ({
  code,
  name,
  subjectId: code,
  faculty: 'PEF',
  required: false,
  credits: 5,
  insertedAt: '09.12.2026 02:45:01',
  limit: 60,
  rank: 12,
  rowId: `9${code.length}${name.length}`,
  met: true,
  reasons: [],
  exemption: null,
  ...patch,
});
const WGD = mk('EBC-WGD', 'Webová grafika a design');
const WAF = mk('EBC-WAF', 'Architektura webových aplikací');
const KRED = mk('KRED', 'Kredit za sport', { faculty: 'CSA', credits: 1, limit: null });

/** The arch every read returns in a phase mode. */
export function phasePage(mode: string): RegistrationPage {
  const rows = added.arch ?? [];
  const pla = rows.find((r) => r.code === 'PLA');
  const others = rows.filter((r) => r.code !== 'PLA');
  // Before and during a send the arch has IS's own rows only.
  if (mode === 'sending' || mode === 'unsent') return { ...added, arch: others };
  if (!mode.startsWith('queue') || !pla)
    return { ...added, arch: [...others, WGD, WAF, ...(pla ? [pla] : [])] };
  const kind = mode === 'queue-rejected' ? ('rejected' as const) : ('waiting' as const);
  const label = kind === 'rejected' ? 'Žádost zamítnuta' : 'Žádost čeká';
  return {
    ...added,
    arch: [{ ...pla, exemption: { kind, label, sentOn: '09.12.2026' } }, WGD, WAF, ...others, KRED],
  };
}

/** Called once Registrace is open on the phase page. */
export function seedPhase(mode: string, picks: RegPick[]): void {
  const s = useAppStore.getState();
  if (mode === 'sending') {
    // Hold the screen at 2.1 s of the 5 with the first subject in: the send itself hangs.
    const hold = () => {
      const r = useAppStore.getState().registration;
      if (r.send.phase !== 'sending') return;
      s.patchRegistration({
        send: {
          ...r.send,
          attempt: 2,
          startedAt: Date.now() + r.clockOffset - 2100,
          done: picks.slice(0, 1).map((p) => p.code),
        },
      });
    };
    setInterval(hold, 200);
  }
  if (mode === 'result') {
    s.patchRegistration({
      added: [WGD.name, WAF.name, 'Plavání'],
      refused: [
        {
          code: 'EBC-AOS',
          name: 'Architektura operačních systémů',
          reason: 'Předmět nelze zapsat, nesplněné prerekvizity.',
        },
      ],
      sentAt: Date.now(),
    });
  }
  if (mode === 'unsent') {
    s.patchRegistration({
      send: {
        phase: 'unsent',
        attempt: 13,
        startedAt: null,
        codes: [],
        unsent: picks.map((x) => x.code),
      },
    });
  }
}
