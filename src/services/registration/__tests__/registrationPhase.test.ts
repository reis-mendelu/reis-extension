import { describe, expect, it } from 'vitest';
import { LAST_MINUTES_MS, registrationPhase, type PhaseInput } from '../registrationPhase';

const NOW = 1_000_000_000;
const HOUR = 3_600_000;

const base: PhaseInput = {
  sending: false,
  unsent: false,
  refused: 0,
  added: 0,
  due: 0,
  nextPickAt: null,
  now: NOW,
  missing: 1,
  choice: null,
  arch: 2,
  archChosen: 0,
  opened: false,
};
const at = (patch: Partial<PhaseInput>) => registrationPhase({ ...base, ...patch });

describe('registrationPhase (stepper: Výběr → Čekání → Odeslání → V pořadí)', () => {
  it('starts in Výběr before the opening with nothing picked', () => {
    expect(at({})).toEqual({ phase: 'choose', lastMinutes: false });
  });

  it('stays in Výběr while picks wait and a requirement is still missing', () => {
    expect(at({ due: 2, nextPickAt: NOW + 2 * HOUR }).phase).toBe('choose');
  });

  it('moves to Čekání once picks wait and nothing is missing', () => {
    expect(at({ due: 2, nextPickAt: NOW + 2 * HOUR, missing: 0 }).phase).toBe('wait');
  });

  it('Hotovo moves to Čekání even with a requirement missing (rule 5: warns, never blocks)', () => {
    expect(at({ due: 2, nextPickAt: NOW + 2 * HOUR, choice: 'done' }).phase).toBe('wait');
  });

  it('Upravit výběr goes back to Výběr even when nothing is missing', () => {
    const p = at({ due: 2, nextPickAt: NOW + 2 * HOUR, missing: 0, choice: 'editing' });
    expect(p.phase).toBe('choose');
  });

  it('lands on the last 15 minutes whatever was picked or pressed', () => {
    const p = at({ due: 2, nextPickAt: NOW + 10 * 60_000 });
    expect(p).toEqual({ phase: 'wait', lastMinutes: true });
    expect(at({ due: 2, nextPickAt: NOW + LAST_MINUTES_MS }).lastMinutes).toBe(true);
  });

  it('keeps Výběr in the last 15 minutes only when the student asked to edit', () => {
    const p = at({
      due: 2,
      nextPickAt: NOW + 10 * 60_000,
      choice: 'editing',
      editingSince: NOW - 60_000,
    });
    expect(p).toEqual({ phase: 'choose', lastMinutes: true });
  });

  it('the next send counting down beats an earlier result on screen', () => {
    const p = at({ due: 1, nextPickAt: NOW + 5 * 60_000, refused: 1, unsent: true });
    expect(p.phase).toBe('wait');
  });

  it('Odeslání while the send is in flight', () => {
    expect(at({ sending: true, due: 2 }).phase).toBe('send');
  });

  it('Odeslání when the send ran out of time, or IS refused a pick', () => {
    expect(at({ unsent: true, due: 2 }).phase).toBe('send');
    expect(at({ refused: 1, arch: 4, archChosen: 2, opened: true }).phase).toBe('send');
  });

  it('Odeslání when picks are due now and about to go out', () => {
    expect(at({ due: 1, nextPickAt: null, opened: true }).phase).toBe('send');
  });

  it('V pořadí after a send with nothing left to do', () => {
    expect(at({ added: 3, arch: 5, archChosen: 3, missing: 0, opened: true }).phase).toBe('queue');
  });

  it('V pořadí after a restart, from the arch alone (the send result is memory only)', () => {
    expect(at({ arch: 5, archChosen: 3, missing: 0, opened: true }).phase).toBe('queue');
  });

  it('back to Výběr after a send when a requirement is still missing', () => {
    expect(at({ added: 1, arch: 3, archChosen: 1, missing: 1, opened: true }).phase).toBe('choose');
  });

  it('a compulsory-only plan is V pořadí once the window is open', () => {
    expect(at({ arch: 2, archChosen: 0, missing: 0, opened: true }).phase).toBe('queue');
    expect(at({ arch: 2, archChosen: 0, missing: 0, opened: false }).phase).toBe('choose');
  });

  it('unknown requirements: V pořadí only after the opening, with the student’s own subjects', () => {
    expect(at({ missing: null, arch: 3, archChosen: 1, opened: true }).phase).toBe('queue');
    expect(at({ missing: null, arch: 3, archChosen: 1, opened: false }).phase).toBe('choose');
  });

  it('an edit begun before the last 15 minutes gives way to the countdown (review #872)', () => {
    const at10 = NOW + 10 * 60_000;
    expect(at({ nextPickAt: at10, choice: 'editing', editingSince: NOW - HOUR }).phase).toBe(
      'wait'
    );
    expect(at({ nextPickAt: at10, choice: 'editing', editingSince: NOW - 60_000 }).phase).toBe(
      'choose'
    );
  });

  it('a pick whose window has closed is not due: no Odeslání without a send (review #872)', () => {
    expect(at({ due: 0, nextPickAt: null, missing: 1 }).phase).toBe('choose');
  });

  it('Upravit výběr from V pořadí goes back to Výběr (rule 11), but never over a send', () => {
    const queued = { arch: 5, archChosen: 3, missing: 0, opened: true };
    expect(at({ ...queued, choice: 'editing' }).phase).toBe('choose');
    expect(at({ ...queued, choice: 'editing', sending: true }).phase).toBe('send');
    expect(at({ ...queued, choice: 'editing', due: 1 }).phase).toBe('send');
  });

  it('Hotovo after the opening with something missing still reaches V pořadí (rule 5)', () => {
    const open = { arch: 3, archChosen: 1, missing: 1, opened: true };
    expect(at(open).phase).toBe('choose');
    expect(at({ ...open, choice: 'done' }).phase).toBe('queue');
  });
});
