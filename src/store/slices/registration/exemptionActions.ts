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
 * thing held, in memory for this run only, is which subjects are being or were
 * sent (`exemptionSent`). It is set before the POST and lifted only when a read
 * made after the POST shows IS still offers the žádost, so neither Back nor a
 * stale read can e-mail the garant twice.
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
  const sent = () => get().registration.exemptionSent;
  const lock = (code: string) => {
    if (!sent().includes(code)) patch({ exemptionSent: [...sent(), code] });
  };
  const unlock = (code: string) => patch({ exemptionSent: sent().filter((c) => c !== code) });

  /** A read of registrace.pl begun after the POST (never one already under way). */
  const readAfterPost = async (code: string): Promise<'taken' | 'open' | 'unknown'> => {
    try {
      const io = get().registrationIo;
      const studium = await io.studium();
      if (!studium) return 'unknown';
      const { value } = await io.loadPage(studium);
      if (!value.arch) return 'unknown';
      const kind = value.arch.find((r) => r.code === code)?.exemption?.kind;
      return kind === 'available' ? 'open' : 'taken';
    } catch (e) {
      logError('Registration.readAfterExemption', e);
      return 'unknown';
    }
  };

  return {
    openExemption: async (row) => {
      if (row.exemption?.kind !== 'available') return;
      if (sent().includes(row.code)) return;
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
      if (!d?.form || d.phase === 'sending' || sent().includes(d.code)) return false;
      const { code } = d;
      lock(code);
      update(code, { phase: 'sending', message: '' });
      const answer = await get()
        .registrationIo.exemptionSend(d.form, text)
        .catch((e: unknown) => {
          logError('Registration.sendExemption', e);
          return { kind: 'failed' as const };
        });
      // IS handed its own form back: it plainly did not take this one.
      if (answer.kind === 'emptyReason' || (answer.kind === 'notConfirmed' && answer.message)) {
        unlock(code);
        update(
          code,
          answer.kind === 'notConfirmed'
            ? { phase: 'notConfirmed', message: answer.message }
            : { phase: 'ready' }
        );
        return false;
      }
      // Anything else may hide a žádost IS took: only a read made after the POST decides.
      const after = await readAfterPost(code);
      await get().loadRegistration({ force: true });
      if (after === 'taken') {
        void trackFeatureSignal('registration_exemption_send');
        if (draft()?.code === code) patch({ exemption: null });
        return true;
      }
      if (after === 'open') {
        unlock(code);
        update(code, { phase: answer.kind === 'failed' ? 'failed' : 'notConfirmed' });
      } else update(code, { phase: 'unknown' });
      return false;
    },

    closeExemption: () => patch({ exemption: null }),
  };
}
