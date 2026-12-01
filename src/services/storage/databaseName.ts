import type { SchoolId } from '../../utils/schoolProfiles';

/**
 * The IndexedDB database for a school: `reis_db` for MENDELU, unchanged, and
 * `reis_db@<id>` for any other. The iframe's database lives at the
 * extension's own origin, one origin for every school, and
 * `utils/userParams.ts` wipes it when the student id changes: with one shared
 * name, a browser with two schools would wipe one for the other.
 *
 * Demo mode (`mock`) keeps its own database at every school, so seeded data
 * never reaches a real one.
 */
export function databaseName(school: SchoolId, mock: boolean): string {
  const base = mock ? 'reis_db_mock' : 'reis_db';
  return school === 'mendelu' ? base : `${base}@${school}`;
}
