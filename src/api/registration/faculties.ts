/**
 * registrace.pl names a window by its workplace ("Provozně ekonomická
 * fakulta"); subjects carry the catalogue abbreviation (PEF, CSA). This maps
 * one onto the other, from the window tables of 8 Dec 2026.
 */
const WORKPLACES: Array<[RegExp, string]> = [
  [/^provozně ekonomická/i, 'PEF'],
  [/^agronomická/i, 'AF'],
  [/^zahradnická/i, 'ZF'],
  [/^lesnická a dřevařská/i, 'LDF'],
  [/^fakulta regionálního rozvoje/i, 'FRRMS'],
  [/^institut celoživotního/i, 'ICV'],
  [/^centrum sportovních/i, 'CSA'],
  [/^rektorát/i, 'RE'],
];

export function facultyOfWorkplace(workplace: string): string | null {
  const name = workplace.trim();
  return WORKPLACES.find(([re]) => re.test(name))?.[1] ?? null;
}
