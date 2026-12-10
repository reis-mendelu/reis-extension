import { describe, expect, it } from 'vitest';
import { sendOutcome } from '../sendOutcome';
import { initialRegistrationState } from '../../../store/slices/registration/registrationTypes';

describe('sendOutcome', () => {
  it("a finished send ends the student's Hotovo, so what is left is judged again (review #872)", () => {
    const state = { ...initialRegistrationState, choice: 'done' as const, choiceAt: 1 };
    const update = sendOutcome(state, { kind: 'finished', results: {} }, null);
    expect(update.choice).toBeNull();
    expect(update.choiceAt).toBeNull();
  });
});
