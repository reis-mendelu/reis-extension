import { useMemo } from 'react';
import { STUDY_AIDS, type StudyAidsEntry } from '../data/studyAids';
import { useAppStore } from '../store/useAppStore';
import { studyAidsFor } from '../utils/studyAids';
import { useViewer } from './useViewer';

/**
 * The links shown at one place (under Předměty, or in the profile) to this
 * student's field, decided on the device.
 */
export function useStudyAids(home: StudyAidsEntry['home']): StudyAidsEntry[] {
  const audiences = useAppStore((s) => s.studyAids);
  const viewer = useViewer();
  return useMemo(
    () =>
      studyAidsFor(
        audiences,
        viewer,
        STUDY_AIDS.filter((e) => e.home === home)
      ),
    [audiences, viewer, home]
  );
}
