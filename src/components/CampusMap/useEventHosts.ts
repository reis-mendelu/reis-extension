import { useMemo } from 'react';
import { useAppStore } from '../../store/useAppStore';
import type { MapEvent, Society } from '../../types/events';

/**
 * The other societies that posted the same event (utils/sameOccasion), as the
 * catalog names them. An id the catalog does not know is left out rather than
 * shown as a bare id.
 */
export function useCoHosts(event: Pick<MapEvent, 'coHostIds'>): Society[] {
  const societies = useAppStore((s) => s.societies);
  const ids = event.coHostIds;
  return useMemo(
    () => (ids ?? []).map((id) => societies[id]).filter((s): s is Society => !!s),
    [ids, societies]
  );
}

/** "SPLDF a USAF", "A, B a C": every host, in the language's own list form.
 *  One host keeps its full name; several use their short names, or the
 *  first long name pushes the others off the one line the card gives them. */
export function hostNames(hosts: Society[], language: string): string {
  if (hosts.length === 1) return hosts[0]!.name;
  const locale = language === 'en' ? 'en' : 'cs';
  return new Intl.ListFormat(locale, { type: 'conjunction' }).format(
    hosts.map((h) => h.shortName || h.name)
  );
}
