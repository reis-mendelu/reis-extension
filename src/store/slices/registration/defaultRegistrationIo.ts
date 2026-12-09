import {
  fetchPlanGroups,
  fetchRegistrationPage,
  searchRegistration,
} from '../../../api/registration/registration';
import { addToArch, removeFromArch } from '../../../api/registration/registrationWrite';
import { getUserParams } from '../../../utils/userParams';
import type { RegistrationIo } from './registrationTypes';

/** The real IS. The dev webapp swaps in a fixture-backed one (dev/registrationSeed.ts). */
export const defaultRegistrationIo: RegistrationIo = {
  studium: async () => (await getUserParams())?.studium ?? null,
  loadPage: fetchRegistrationPage,
  loadPlan: fetchPlanGroups,
  search: searchRegistration,
  add: addToArch,
  remove: removeFromArch,
};
