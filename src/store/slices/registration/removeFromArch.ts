import type { AppState } from '../../types';
import type { RegistrationContext } from '../../../api/registration/registration';
import { logError } from '../../../utils/reportError';
import type { RegistrationState } from './registrationTypes';

/** "Odebrat" on a registered subject (mockup 4a): true when IS no longer lists it. */
export function makeRemoveFromArch(
  get: () => AppState,
  patch: (p: Partial<RegistrationState>) => void,
  ctx: () => RegistrationContext
): (rowId: string) => Promise<boolean> {
  return async (rowId) => {
    patch({ removing: rowId });
    try {
      const page = await get().registrationIo.remove(ctx(), [rowId]);
      const removed = page.arch !== null && !page.arch.some((r) => r.rowId === rowId);
      const prev = get().registration.page;
      patch({
        removing: null,
        ...(page.arch
          ? {
              page: {
                ...page,
                windows: page.windows.length ? page.windows : (prev?.windows ?? []),
              },
            }
          : {}),
      });
      return removed;
    } catch (e) {
      logError('Registration.removeFromArch', e);
      patch({ removing: null });
      return false;
    }
  };
}
