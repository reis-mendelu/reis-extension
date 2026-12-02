import type { AppSlice } from '../types';
import type { PreparedPage } from '../../api/sendPage/preparePage';
import type { SchoolPagesResult } from '../../api/sendPage/prepareSchoolPages';
import { logError } from '../../utils/reportError';

type Failure = Extract<SchoolPagesResult, { ok: false }>['reason'];

export type SchoolPagesState =
  | { status: 'closed' }
  | { status: 'preparing'; done: number; total: number }
  | { status: 'ready'; prepared: PreparedPage[] }
  | { status: 'failed'; reason: Failure };

export interface SchoolPagesSlice {
  /** "Pomozte reIS s vaší školou" (UIS spec §5.1): every page reIS reads, cleaned, shown, sent on Odeslat. */
  schoolPages: SchoolPagesState;
  /** Opens the sheet and starts fetching and cleaning; from the student's tap only. */
  openSchoolPages: () => Promise<void>;
  closeSchoolPages: () => void;
}

/**
 * Lives in the store, not in the Profil popup that opens it: the popup closes
 * on the tap, and the sheet and its pages must outlive it. A run that finishes
 * after the sheet was closed (or reopened) is dropped: `run` numbers them.
 */
export const createSchoolPagesSlice: AppSlice<SchoolPagesSlice> = (set, get) => {
  let run = 0;
  return {
    schoolPages: { status: 'closed' },
    openSchoolPages: async () => {
      const mine = ++run;
      const live = () => mine === run;
      set({ schoolPages: { status: 'preparing', done: 0, total: 0 } });
      let r: SchoolPagesResult;
      try {
        const { prepareSchoolPages } = await import('../../api/sendPage/prepareSchoolPages');
        const subjects = get().subjects?.data ?? {};
        const folderUrl = Object.values(subjects).find((s) => s.folderUrl)?.folderUrl;
        // `live` also stops the run between pages: closing the sheet makes no
        // further request against the school's IS.
        r = await prepareSchoolPages(
          folderUrl,
          (done, total) => {
            if (live()) set({ schoolPages: { status: 'preparing', done, total } });
          },
          live
        );
      } catch (err) {
        logError('SchoolPagesSlice.open', err);
        r = { ok: false, reason: 'failed' };
      }
      if (!live()) return;
      set({
        schoolPages: r.ok
          ? { status: 'ready', prepared: r.prepared }
          : { status: 'failed', reason: r.reason },
      });
    },
    closeSchoolPages: () => {
      run++;
      set({ schoolPages: { status: 'closed' } });
    },
  };
};
