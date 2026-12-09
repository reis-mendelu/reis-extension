import { postRegistration, type RegistrationContext } from './registration';
import { parseRegistrationPage } from './parsePage';
import type { RegistrationPage } from './types';

// The two writes of subject registration, in their own file like examSwap.ts:
// reIS for Claude must never reach them (mcpStaysReadOnly.test.ts).
//
// Never IS's whole form: that form carries a PRE-CHECKED box for an unfinished
// subject. These POSTs carry only the fields below (anti-goal in the design).

/** Add subjects to the arch. One POST carries every value (Claude's call 3). */
export async function addToArch(
  ctx: RegistrationContext,
  addValues: string[]
): Promise<RegistrationPage> {
  const res = await postRegistration(ctx, [
    ...addValues.map((v): [string, string] => ['_predm_pridat', v]),
    ['_pridat_oznacene', 'Přidat označené předměty'],
  ]);
  return parseRegistrationPage(res.value);
}

/** Remove arch rows (the `_mazane_predmety` row ids, not subject ids). */
export async function removeFromArch(
  ctx: RegistrationContext,
  rowIds: string[]
): Promise<RegistrationPage> {
  const res = await postRegistration(ctx, [
    ...rowIds.map((v): [string, string] => ['_mazane_predmety', v]),
    ['_odebrat_predmety', 'Odebrat označené předměty'],
  ]);
  return parseRegistrationPage(res.value);
}
