import type { AppState } from '../../types';
import { trackFeatureSignal } from '../../../api/featureUsage';
import { logError } from '../../../utils/reportError';
import type { ExemptionDraft, RegistrationSlice, RegistrationState } from './registrationTypes';
import { lastReadSeq } from './exemptionLocks';

type ExemptionActions = Pick<
  RegistrationSlice,
  'openExemption' | 'sendExemptionRequest' | 'closeExemption' | 'setExemptionText'
>;

let openings = 0;

/**
 * A sheet Back left behind that holds nothing of the student's (no outcome to
 * read, no words of their own): reopening Registrace does not bring it back.
 */
export function isUntouched(d: ExemptionDraft | null): boolean {
  if (!d) return false;
  return (
    d.phase === 'loading' || d.phase === 'unavailable' || (d.phase === 'ready' && d.text === null)
  );
}

/**
 * The žádost o výjimku (mockup 10b): read IS's own form first (decision 2), send
 * it, then read registrace.pl again. reIS keeps nothing of its own about a
 * žádost on the device: what the row says is what IS says (decision 4). The one
 * thing held, in memory, is a lock per subject sent (`exemptionSent`): taken
 * before the POST, dropped by the first read of registrace.pl begun after IS
 * answered. Neither Back nor a read begun before the POST can e-mail the garant
 * twice, and once IS has said it did not take it, the button comes back.
 */
export function makeExemptionActions(
  get: () => AppState,
  patch: (p: Partial<RegistrationState>) => void
): ExemptionActions {
  const draft = () => get().registration.exemption;
  const update = (id: number, p: Partial<ExemptionDraft>) => {
    const d = draft();
    if (d?.id === id) patch({ exemption: { ...d, ...p } });
  };
  const locks = () => get().registration.exemptionSent;
  const setLock = (code: string, at: number | null) =>
    patch({
      exemptionSent: [
        ...locks().filter((l) => l.code !== code),
        ...(at === null ? [] : [{ code, at }]),
      ],
    });

  /** A read begun after IS answered (a read already under way is not one). */
  const readAfter = async (at: number): Promise<void> => {
    for (let i = 0; i < 2; i++) {
      await get().loadRegistration({ force: true });
      if ((get().registration.readSeq ?? 0) > at) return;
    }
  };

  return {
    openExemption: async (row) => {
      if (row.exemption?.kind !== 'available') return;
      if (locks().some((l) => l.code === row.code)) return;
      const id = ++openings;
      const { code, name } = row;
      patch({
        exemption: {
          id,
          code,
          name,
          phase: 'loading',
          form: null,
          garant: null,
          message: '',
          text: null,
        },
      });
      const io = get().registrationIo;
      // The garant is a second request (the syllabus): the form does not wait for it.
      if (row.subjectId)
        void io
          .garant(row.subjectId)
          .then((garant) => update(id, { garant }))
          .catch(() => {});
      const form = await io.exemptionForm(row.exemption.href);
      update(id, { form, phase: form ? 'ready' : 'unavailable' });
    },

    sendExemptionRequest: async (text) => {
      const d = draft();
      if (!d?.form || (d.phase !== 'ready' && d.phase !== 'notConfirmed' && d.phase !== 'failed'))
        return false;
      if (locks().some((l) => l.code === d.code)) return false;
      const { id, code } = d;
      setLock(code, Infinity);
      update(id, { phase: 'sending', message: '' });
      const answer = await get()
        .registrationIo.exemptionSend(d.form, text)
        .catch((e: unknown) => {
          logError('Registration.sendExemption', e);
          return { kind: 'failed' as const };
        });
      // IS handed its own form back: it plainly did not take this one.
      if (answer.kind === 'emptyReason' || (answer.kind === 'notConfirmed' && answer.message)) {
        setLock(code, null);
        update(
          id,
          answer.kind === 'notConfirmed'
            ? { phase: 'notConfirmed', message: answer.message }
            : { phase: 'ready' }
        );
        return false;
      }
      // Anything else may hide a žádost IS took: only a read begun after the answer
      // decides, and it settles the lock (settleLocks): that lock is the verdict.
      const at = lastReadSeq();
      setLock(code, at);
      await readAfter(at);
      const lock = locks().find((l) => l.code === code);
      if (lock?.confirmed) {
        void trackFeatureSignal('registration_exemption_send');
        if (draft()?.id === id) patch({ exemption: null });
        return true;
      }
      // IS still offers it: another try is fine. Otherwise nobody knows: stay locked.
      if (!lock) update(id, { phase: answer.kind === 'failed' ? 'failed' : 'notConfirmed' });
      else update(id, { phase: 'unknown' });
      return false;
    },

    closeExemption: () => patch({ exemption: null }),

    setExemptionText: (text) => {
      const d = draft();
      if (d) patch({ exemption: { ...d, text } });
    },
  };
}
