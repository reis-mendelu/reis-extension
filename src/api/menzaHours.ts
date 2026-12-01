import { z } from 'zod';
import { supabase } from '../services/spolky/supabaseClient';
import { isDemoMode } from '../errors/demoMode';
import { logError } from '../utils/reportError';
import type { MenzaHoursOverrides } from '../utils/menzaHours';

const Line = z.string().trim().min(1);
const RowSchema = z.object({
  outlet: z.string(),
  lines_cz: z.array(Line).min(1),
  lines_en: z.array(Line),
});

/**
 * The opening hours a reIS admin set for a canteen or the pizzeria in place of
 * SKM's (`menza_hours`), by Jídelníček tab label. A public, anonymous read:
 * the device downloads the whole table and nothing about the student goes up.
 *
 * `null` when the answer is unknown (a failed request, the demo, the store
 * reviewer's build, which reach nothing), so the caller keeps what it had
 * instead of snapping back to SKM's hours on a bad connection.
 */
export async function fetchMenzaHoursOverrides(): Promise<MenzaHoursOverrides | null> {
  if (isDemoMode() || import.meta.env.VITE_USE_MOCK_DATA === 'true') return null;
  try {
    const { data, error } = await supabase.from('menza_hours').select('outlet, lines_cz, lines_en');
    if (error || !Array.isArray(data)) {
      if (error) logError('Api.fetchMenzaHoursOverrides', error);
      return null;
    }
    const out: MenzaHoursOverrides = {};
    for (const raw of data) {
      const r = RowSchema.safeParse(raw);
      if (r.success) out[r.data.outlet] = { cz: r.data.lines_cz, en: r.data.lines_en };
    }
    return out;
  } catch (err) {
    logError('Api.fetchMenzaHoursOverrides', err);
    return null;
  }
}
