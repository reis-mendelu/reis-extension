import type { AppState } from '../../types';
import { trackFeatureSignal } from '../../../api/featureUsage';
import { logError } from '../../../utils/reportError';
import type { ExemptionDraft, RegistrationSlice, RegistrationState } from './registrationTypes';

type ExemptionActions = Pick<
  RegistrationSlice,
  'openExemption' | 'sendExemptionRequest' | 'closeExemption'
>;

/**
 * The žádost o výjimku (mockup 10b): read IS's own form first (decision 2), send
 * it, then read registrace.pl again. reIS keeps nothing of its own about a
 * žádost: what the row says afterwards is what IS says (decision 4).
 */
export function makeExemptionActions(
  get: () => AppState,
  patch: (p: Partial<RegistrationState>) => void
): ExemptionActions {
  const draft = () => get().registration.exemption;
  const update = (code: string, p: Partial<ExemptionDraft>) => {
    const d = draft();
    if (d?.code === code) patch({ exemption: { ...d, ...p } });
  };

  return {
    openExemption: async (row) => {
      if (row.exemption?.kind !== 'available') return;
      const { code, name } = row;
      patch({
        exemption: { code, name, phase: 'loading', form: null, garant: null, message: '' },
      });
      const io = get().registrationIo;
      const [form, garant] = await Promise.all([
        io.exemptionForm(row.exemption.href),
        row.subjectId ? io.garant(row.subjectId).catch(() => null) : Promise.resolve(null),
      ]);
      update(code, { form, garant, phase: form ? 'ready' : 'unavailable' });
    },

    sendExemptionRequest: async (reason) => {
      const d = draft();
      if (!d?.form || d.phase === 'sending') return false;
      update(d.code, { phase: 'sending', message: '' });
      const answer = await get()
        .registrationIo.exemptionSend(d.form, reason)
        .catch((e: unknown) => {
          logError('Registration.sendExemption', e);
          return { kind: 'failed' as const };
        });
      if (answer.kind === 'sent') {
        void trackFeatureSignal('registration_exemption_send');
        patch({ exemption: null });
        await get().loadRegistration({ force: true });
        return true;
      }
      if (answer.kind === 'notConfirmed')
        update(d.code, { phase: 'notConfirmed', message: answer.message });
      else update(d.code, { phase: answer.kind === 'emptyReason' ? 'ready' : 'failed' });
      return false;
    },

    closeExemption: () => patch({ exemption: null }),
  };
}
