import { describe, it, expect } from 'vitest';
import cs from '../locales/cs.json';
import en from '../locales/en.json';

/** Registrace must read whole in English too (mockup 6d): same keys, same placeholders. */
type Tree = { [k: string]: string | Tree };
/** Every string under `registration`, nested blocks (`exemption`) as dotted keys. */
const flat = (t: Tree, at = ''): Record<string, string> =>
  Object.fromEntries(
    Object.entries(t).flatMap(([k, v]) =>
      typeof v === 'string' ? [[at + k, v]] : Object.entries(flat(v, `${at}${k}.`))
    )
  );
const reg = (l: unknown) => flat((l as { registration: Tree }).registration);
const slots = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe('registration i18n', () => {
  it('has the same keys in cs and en', () => {
    expect(Object.keys(reg(en)).sort()).toEqual(Object.keys(reg(cs)).sort());
  });

  it('has the same placeholders in each pair, and no empty string', () => {
    for (const [k, v] of Object.entries(reg(cs))) {
      expect([k, slots(reg(en)[k] ?? '')]).toEqual([k, slots(v)]);
      expect([k, v.trim() !== '' && (reg(en)[k] ?? '').trim() !== '']).toEqual([k, true]);
    }
  });

  it('says credits as "cr." in English, never "kr."', () => {
    expect(Object.values(reg(en)).filter((v) => /\bkr\./.test(v))).toEqual([]);
  });
});
