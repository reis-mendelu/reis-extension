import type { ArchRow } from '../src/api/registration/types';
import { takingNow } from '../src/services/registration/prereqInProgress';
import { useAppStore } from '../src/store/useAppStore';

const row = (over: Partial<ArchRow>): ArchRow => ({
  code: 'EBC-WAF',
  name: 'Architektura webových aplikací',
  subjectId: '167348',
  faculty: 'PEF',
  required: false,
  credits: 5,
  insertedAt: '09.12.2026 02:45:01',
  limit: 32,
  rank: 32,
  rowId: '3263107',
  met: false,
  reasons: [],
  exemption: null,
  ...over,
});

/**
 * `?registration=prereq`: the first live send (9 Dec). One row waits on a
 * prerequisite the student is taking now (a calm grey line), one on a
 * prerequisite neither passed nor in progress (IS's words, red).
 */
export function seedPrereq(): void {
  const s = useAppStore.getState();
  const page = s.registration.page;
  const now = takingNow(s.studyPlanDual?.cz ?? null)[0] ?? {
    code: 'EBC-VWA',
    name: 'Vývoj webových aplikací',
  };
  if (!page) return;
  s.patchRegistration({
    page: {
      ...page,
      arch: [
        ...(page.arch ?? []),
        row({ reasons: [`Nesplněné prerekvizity: ${now.code}.`] }),
        row({
          code: 'EBC-PDS',
          name: 'Pokročilé databázové systémy',
          subjectId: '167400',
          rowId: '3263110',
          reasons: ['Nesplněné prerekvizity: EBC-DS.'],
        }),
      ],
    },
  });
  // The calm line needs a subject in progress: the snapshot's, or this one.
  if (takingNow(s.studyPlanDual?.cz ?? null).length === 0)
    console.warn('prereq seed: no subject in progress in the snapshot');
}
