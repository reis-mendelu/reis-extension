import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Registrace předmětů is on the PHONE tree only, for now.
 *
 * Reason: v1 is phone first (decision 11 of
 * docs/superpowers/specs/2026-12-09-subject-registration-design.md); the
 * extension is the next step. The send has to run while reIS is open on the
 * device that wakes the student at 02:45, and that is the phone.
 *
 * Both halves are pinned. The files below are the phone's, and nothing outside
 * src/components/mobile/ may import them, so the extension does not grow half
 * of the feature by a "let's just reuse this component". The shared parts
 * (src/api/registration/, src/services/registration/, the store slice) are on
 * both trees already and are not listed: the extension will reuse them.
 */
const SRC = resolve(process.cwd(), 'src');

const PHONE_ONLY = [
  'components/mobile/registration/ArchExemptionNote.tsx',
  'components/mobile/registration/ExemptionSheet.tsx',
  'components/mobile/registration/RegistrationAddSheet.tsx',
  'components/mobile/registration/RegistrationGroupCard.tsx',
  'components/mobile/registration/RegistrationRow.tsx',
  'components/mobile/registration/RegistrationSearch.tsx',
  'components/mobile/registration/RegistrationSheet.tsx',
  'components/mobile/registration/RegistrationSubjectRow.tsx',
  'components/mobile/registration/RemoveArchSheet.tsx',
  'components/mobile/registration/SubjectFacts.tsx',
  'components/mobile/registration/exemptionChip.ts',
  'components/mobile/registration/format.ts',
  'components/mobile/registration/needText.ts',
  'components/mobile/registration/chooseBanner.ts',
  'components/mobile/registration/screenHold.ts',
  'components/mobile/registration/useRegistrationView.ts',
  'components/mobile/registration/useScreenHold.ts',
  'components/mobile/registration/useZameraniFilter.ts',
  'components/mobile/registration/ExchangeRow.tsx',
  'components/mobile/registration/GroupProgress.tsx',
  'components/mobile/registration/PlanNotes.tsx',
  'components/mobile/registration/usePrereqInProgress.ts',
  'components/mobile/registration/LastMinutes.tsx',
  'components/mobile/registration/RegistrationBar.tsx',
  'components/mobile/registration/RegistrationStepper.tsx',
  'components/mobile/registration/WaitPhase.tsx',
  'components/mobile/registration/WaitingPicksCard.tsx',
  'components/mobile/registration/AddEntry.tsx',
  'components/mobile/registration/ChoosePath.tsx',
  'components/mobile/registration/ChoosePhase.tsx',
  'components/mobile/registration/GroupBar.tsx',
  'components/mobile/registration/GroupBody.tsx',
  'components/mobile/registration/NoPlanCard.tsx',
  'components/mobile/registration/PathCard.tsx',
  'components/mobile/registration/ProgressRing.tsx',
  'components/mobile/registration/ZameraniCardView.tsx',
  'components/mobile/registration/ZameraniPicker.tsx',
  'components/mobile/registration/pathText.ts',
  'components/mobile/registration/BarShell.tsx',
  'components/mobile/registration/PhaseBars.tsx',
  'components/mobile/registration/PhaseParts.tsx',
  'components/mobile/registration/QueuePhase.tsx',
  'components/mobile/registration/ResultDonut.tsx',
  'components/mobile/registration/ResultPhase.tsx',
  'components/mobile/registration/ResultTodos.tsx',
  'components/mobile/registration/RozvrhCard.tsx',
  'components/mobile/registration/SendingPhase.tsx',
  'components/mobile/registration/SignedOutBanner.tsx',
  'components/mobile/registration/SubjectList.tsx',
  'components/mobile/registration/UnsentPhase.tsx',
];

/**
 * Touched by registration work but not phone-only, named so the tree-parity
 * hook sees the decision: SheetHost is the phone's screen host (it renders the
 * two Registrace screens), and requirements.ts, zameraniCards.ts, choosePath.ts, sendResult.ts, archStatus.ts, duePicks.ts, isGroupStatus.ts, subPlan.ts, prereqInProgress.ts and
 * homeFaculty.ts are shared logic the extension will reuse when its Registrace lands.
 */
const ALSO_PHONE_REGISTRATION = [
  'components/mobile/sheets/SheetHost.tsx',
  'services/registration/requirements.ts',
  'services/registration/isGroupStatus.ts',
  'services/registration/subPlan.ts',
  'services/registration/prereqInProgress.ts',
  'services/registration/registrationPhase.ts',
  'services/registration/homeFaculty.ts',
  'services/registration/zameraniCards.ts',
  'services/registration/choosePath.ts',
  'services/registration/sendResult.ts',
  'services/registration/archStatus.ts',
  'services/registration/duePicks.ts',
];

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(ts|tsx)$/.test(name)) out.push(p);
  }
  return out;
}

describe('registration placement', () => {
  it('the files it names exist', () => {
    for (const f of ALSO_PHONE_REGISTRATION) expect(statSync(join(SRC, f)).isFile()).toBe(true);
  });

  it('lists every file of the phone folder', () => {
    const onDisk = readdirSync(join(SRC, 'components/mobile/registration'))
      .filter((n) => /\.(ts|tsx)$/.test(n))
      .map((n) => `components/mobile/registration/${n}`)
      .sort();
    expect(onDisk).toEqual([...PHONE_ONLY].sort());
  });

  it('nothing outside the phone tree imports them', () => {
    const offenders = walk(SRC)
      .map((p) => relative(SRC, p))
      .filter((p) => !p.startsWith('components/mobile/') && !p.startsWith('test/guards/'))
      .filter((p) => readFileSync(join(SRC, p), 'utf8').includes('mobile/registration/'));
    expect(offenders).toEqual([]);
  });

  it('the phone reaches it from Předměty', () => {
    const subjects = readFileSync(
      join(SRC, 'components/mobile/screens/SubjectsScreen.tsx'),
      'utf8'
    );
    expect(subjects).toContain('RegistrationRow');
  });

  it('the capability registry records the desktop omission and its reason', () => {
    const caps = readFileSync(join(SRC, 'features/capabilities.ts'), 'utf8');
    expect(caps).toMatch(/subjectRegistration:[\s\S]*?v1 is phone first[\s\S]*?mobile: 'present'/);
  });
});
