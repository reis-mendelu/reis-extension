import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { vi } from 'vitest';
import { useAppStore } from '../../../useAppStore';
import { parseExemptionForm, type ExemptionForm } from '../../../../api/registration/exemption';
import { parseRegistrationPage } from '../../../../api/registration/parsePage';
import type { ArchRow, RegistrationPage } from '../../../../api/registration/types';
import type { RegistrationIo } from '../registrationTypes';

/** The anonymised 2026-12-09 captures, shared by the žádost store tests. */
const fx = (name: string) =>
  readFileSync(
    resolve(__dirname, '../../../../api/registration/__fixtures__/zadost', name),
    'utf8'
  );
export const form = parseExemptionForm(fx('form.html')) as ExemptionForm;
export const page = parseRegistrationPage(fx('arch-over-limit.html'));
export const pla = page.arch?.find((r) => r.code === 'PLA') as ArchRow;

/** IS's page once it lists PLA's žádost. */
export const taken: RegistrationPage = {
  ...page,
  arch: (page.arch ?? []).map((r) =>
    r.code === 'PLA'
      ? { ...r, exemption: { kind: 'waiting' as const, label: '', sentOn: null } }
      : r
  ),
};
/** IS's page with PLA gone from the arch. */
export const gone: RegistrationPage = {
  ...page,
  arch: (page.arch ?? []).filter((r) => r.code !== 'PLA'),
};

export const read = (value: RegistrationPage) =>
  vi.fn(async () => ({ value, serverDate: null, midpoint: 0 }));

export function io(over: Partial<RegistrationIo> = {}): RegistrationIo {
  return {
    studium: async () => '100001',
    loadPage: read(page),
    // Opening Registrace loads the plan in the background: answer it, so no error
    // is logged after a test file has already ended (CI teardown error).
    loadPlan: vi.fn(async () => ({ plan: null, page })),
    search: vi.fn(),
    add: vi.fn(),
    remove: vi.fn(),
    exemptionForm: vi.fn(async () => form),
    exemptionSend: vi.fn(async () => ({ kind: 'unconfirmed' as const })),
    garant: vi.fn(async () => 'Mgr. Jan Novák'),
    ...over,
  } as RegistrationIo;
}

export const state = () => useAppStore.getState().registration.exemption;
export const locked = () => useAppStore.getState().registration.exemptionSent.map((l) => l.code);

export function reset() {
  useAppStore.getState().closeExemption();
  const r = useAppStore.getState().registration;
  useAppStore.setState({ registration: { ...r, exemptionSent: [], readSeq: null } });
}
