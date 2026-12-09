import archHtml from '../src/api/registration/__fixtures__/zadost/arch-over-limit.html?raw';
import formHtml from '../src/api/registration/__fixtures__/zadost/form.html?raw';
import { parseExemptionForm } from '../src/api/registration/exemption';
import { parseRegistrationPage } from '../src/api/registration/parsePage';
import type { ArchRow, RegistrationPage } from '../src/api/registration/types';
import type { RegistrationIo } from '../src/store/slices/registration/registrationTypes';
import { useAppStore } from '../src/store/useAppStore';

/**
 * The žádost o výjimku on the dev webapp (mockup row 10), from the anonymised
 * fixtures and never IS. `?registration=` seeds:
 * - `zadost`: PLA over its limit, the red row with Požádat o výjimku (10a);
 * - `zadost-sheet`: the same with the žádost sheet open (10b);
 * - `zadost-states`: a waiting, an approved and a rejected žádost (10c). IS's
 *   own icons for these are not seen yet: these rows are made up here.
 */
const exemptionPage: RegistrationPage = parseRegistrationPage(archHtml);
const form = parseExemptionForm(formHtml);
let sentInDev = false;

/**
 * What every read of registrace.pl returns in a `zadost` mode: the states page in
 * `zadost-states`, else the fixture, with PLA waiting once the harness "sent" it.
 */
export function exemptionPageNow(mode: string): RegistrationPage {
  if (mode === 'zadost-states') return statesPage();
  if (!sentInDev) return exemptionPage;
  const arch = (exemptionPage.arch ?? []).map((r) =>
    r.code === 'PLA'
      ? { ...r, exemption: { kind: 'waiting' as const, label: '', sentOn: null } }
      : r
  );
  return { ...exemptionPage, arch };
}

export const exemptionIo: Pick<RegistrationIo, 'exemptionForm' | 'exemptionSend' | 'garant'> = {
  exemptionForm: async () => form,
  // The harness never sends: IS's answer is unconfirmed, and the next read lists it as waiting.
  exemptionSend: async () => {
    sentInDev = true;
    return { kind: 'unconfirmed' };
  },
  garant: async () => 'Mgr. Jan Novák',
};

const APPROVED: ArchRow = {
  code: 'EBC-VA1',
  name: 'Vývoj aplikací pro Android 1',
  subjectId: '900101',
  faculty: 'PEF',
  required: false,
  credits: 5,
  insertedAt: '05.12.2026 21:02:11',
  limit: 40,
  rank: 41,
  rowId: '900974',
  met: true,
  reasons: [],
  exemption: { kind: 'approved', label: 'Výjimka udělena', sentOn: null },
};

function statesPage(): RegistrationPage {
  const arch = (exemptionPage.arch ?? []).map((r): ArchRow => {
    if (r.code === 'PLA')
      return {
        ...r,
        exemption: { kind: 'waiting', label: 'Žádost čeká', sentOn: '09.12.2026' },
      };
    if (r.code === 'LEZ')
      return {
        ...r,
        name: 'Badminton',
        code: 'BAD',
        limit: 24,
        rank: 30,
        met: false,
        reasons: ['Překročen limit přihlášených.'],
        exemption: { kind: 'rejected', label: 'Žádost zamítnuta', sentOn: null },
      };
    return r;
  });
  return { ...exemptionPage, arch: [arch[1]!, APPROVED, arch[2]!, arch[0]!, arch[3]!] };
}

/** Called once the registration seed has opened Registrace on the fixture page. */
export async function seedExemption(mode: string): Promise<void> {
  const s = useAppStore.getState();
  // The arch is below the fold: bring it into view for the screenshot.
  setTimeout(() => {
    document
      .querySelector('[data-testid="registration-registered"]')
      ?.scrollIntoView({ block: 'start' });
  }, 300);
  if (mode === 'zadost-sheet') {
    const pla = exemptionPage.arch?.find((r) => r.code === 'PLA');
    if (pla) await s.openExemption(pla);
  }
}
