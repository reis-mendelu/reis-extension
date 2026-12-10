import { useEffect, useMemo } from 'react';
import { useAppStore } from '../../store/useAppStore';

export interface ZameraniPicks {
  effectivePicks: Set<string>;
  togglePick: (normalizedName: string) => void;
}

/**
 * The student's zaměření picks, from the store, so Studijní plán and every
 * Registrace screen open at once see the same picks (they used to hold one
 * copy each). Read from IndexedDB on first use.
 */
export function useZameraniPicks(): ZameraniPicks {
  const picks = useAppStore((s) => s.zameraniPicks);
  const load = useAppStore((s) => s.loadZameraniPicks);
  const togglePick = useAppStore((s) => s.toggleZameraniPick);
  useEffect(() => {
    if (picks === null) void load();
  }, [picks, load]);
  const effectivePicks = useMemo(() => new Set(picks ?? []), [picks]);
  return { effectivePicks, togglePick };
}
