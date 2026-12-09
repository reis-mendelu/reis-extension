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
 * žádost on the device: what the row says is what IS says (decision 4). The one
 * thing held, in memory for this run only, is which subjects were just sent
 * (`exemptionSent`), so a read that started before the POST cannot offer the
 * button again and e-mail the garant twice.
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
  const markSent = (code: string) => {
    const sent = get().registration.exemptionSent;
    if (!sent.includes(code)) patch({ exemptionSent: [...sent, code] });
    if (draft()?.code === code) patch({ exemption: null });
  };
  /** After an unclear answer: did IS take it after all? */
  const stillOffered = (code: string) =>
    get().registration.page?.arch?.find((r) => r.code === code)?.exemption?.kind === 'available';

  return {
    openExemption: async (row) => {
      if (row.exemption?.kind !== 'available') return;
      if (get().registration.exemptionSent.includes(row.code)) return;
      const { code, name } = row;
      patch({
        exemption: { code, name, phase: 'loading', form: null, garant: null, message: '' },
      });
      const io = get().registrationIo;
      // The garant is a second request (the syllabus): the form does not wait for it.
      if (row.subjectId)
        void io
          .garant(row.subjectId)
          .then((garant) => update(code, { garant }))
          .catch(() => {});
      const form = await io.exemptionForm(row.exemption.href);
      update(code, { form, phase: form ? 'ready' : 'unavailable' });
    },

    sendExemptionRequest: async (text) => {
      const d = draft();
      if (!d?.form || d.phase === 'sending') return false;
      const { code } = d;
      update(code, { phase: 'sending', message: '' });
      const answer = await get()
        .registrationIo.exemptionSend(d.form, text)
        .catch((e: unknown) => {
          logError('Registration.sendExemption', e);
          return { kind: 'failed' as const };
        });
      if (answer.kind === 'sent') {
        void trackFeatureSignal('registration_exemption_send');
        markSent(code);
        await get().loadRegistration({ force: true });
        return true;
      }
      if (answer.kind === 'emptyReason') {
        update(code, { phase: 'ready' });
        return false;
      }
      // A timeout or an answer page reIS has not seen may hide a žádost IS took:
      // read IS again before offering another send.
      if (answer.kind === 'failed' || !answer.message) {
        await get().loadRegistration({ force: true });
        if (!stillOffered(code)) {
          markSent(code);
          return true;
        }
      }
      update(
        code,
        answer.kind === 'notConfirmed'
          ? { phase: 'notConfirmed', message: answer.message }
          : { phase: 'failed' }
      );
      return false;
    },

    closeExemption: () => patch({ exemption: null }),
  };
}
