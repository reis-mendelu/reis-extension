import { adminAuthClient } from '@/services/admin/authClient';
import { logError } from '@/utils/reportError';
import { DEV_SOCIETY } from '@/utils/mock/devSociety';
import type { MenzaHoursOverride } from '@/utils/menzaHours';

/**
 * Sets, and clears, the opening hours shown for a canteen or the pizzeria in
 * place of SKM's, for every student. Runs under the admin session; RLS lets
 * only reis_admin write. What goes up is the hours the ADMIN typed.
 *
 * In dev:web the seeded session cannot satisfy RLS, so writes are only
 * pretended (the same rule isNoticeMutesAdmin and societyPosts follow).
 */
export async function saveMenzaHours(outlet: string, hours: MenzaHoursOverride): Promise<boolean> {
  if (DEV_SOCIETY) return true;
  const { error } = await adminAuthClient
    .from('menza_hours')
    .upsert(
      { outlet, lines_cz: hours.cz, lines_en: hours.en, set_at: new Date().toISOString() },
      { onConflict: 'outlet' }
    );
  if (error) logError('Api.saveMenzaHours', error);
  return !error;
}

export async function clearMenzaHours(outlet: string): Promise<boolean> {
  if (DEV_SOCIETY) return true;
  // RLS turns a refused DELETE into zero rows, not an error: ask for the
  // deleted outlet back, or a refused clear reads as done while every student
  // keeps seeing the old hours. The console only offers to clear hours it
  // knows are set, so no row back means the delete did not happen.
  const { data, error } = await adminAuthClient
    .from('menza_hours')
    .delete()
    .eq('outlet', outlet)
    .select('outlet');
  if (error) logError('Api.clearMenzaHours', error);
  return !error && Array.isArray(data) && data.length > 0;
}
