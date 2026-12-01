import { z } from 'zod';
import { adminAuthClient } from '@/services/admin/authClient';
import { logError } from '@/utils/reportError';
import { DEV_SOCIETY } from '@/utils/mock/devSociety';

const Schema = z.object({
  schools: z.array(
    z.object({ school: z.string(), today: z.number(), d7: z.number(), d30: z.number() })
  ),
});

/**
 * Installs per UIS school (spec 2026-12-01, Q26): distinct installs that opened
 * reIS today, over the last 7 and the last 30 days. INSTALLS, never people; -1
 * means 1 to 4, the console's floor. Largest school first, a school with no
 * install in 30 days left out.
 */
export type SchoolInstalls = z.infer<typeof Schema>;

/** Admin-only aggregate read, defined in supabase/migrations/20261201120000_school_every_uis.sql. */
export async function fetchSchoolInstalls(): Promise<SchoolInstalls | null> {
  if (DEV_SOCIETY) return null;
  const { data, error } = await adminAuthClient.rpc('school_installs');
  if (error) {
    logError('Api.fetchSchoolInstalls', error);
    return null;
  }
  const parsed = Schema.safeParse(data);
  if (!parsed.success) {
    logError('Api.fetchSchoolInstalls', new Error('malformed school_installs'));
    return null;
  }
  return parsed.data;
}
