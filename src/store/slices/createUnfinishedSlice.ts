import type { AppSlice } from '../types';
import type { UnfinishedSubject } from '../../api/registration/parseUnfinished';

/**
 * IS's "Neukončené předměty" (registrace.pl): subjects left unfinished in an
 * earlier period that must be enrolled again. Shown on both trees' Předměty.
 * Empty until a read of registrace.pl says otherwise, and an empty list shows
 * nothing.
 */
export interface UnfinishedSlice {
  unfinishedSubjects: UnfinishedSubject[];
  setUnfinishedSubjects: (subjects: UnfinishedSubject[]) => void;
}

export const createUnfinishedSlice: AppSlice<UnfinishedSlice> = (set) => ({
  unfinishedSubjects: [],
  setUnfinishedSubjects: (subjects) => set({ unfinishedSubjects: subjects }),
});
