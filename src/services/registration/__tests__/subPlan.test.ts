import { describe, expect, it } from 'vitest';
import { isExchange, exchangeRange, specializaceOf, zameraniApplies } from '../subPlan';

describe('exchange subjects (EXA-UP)', () => {
  it("knows them by code or by IS's name", () => {
    expect(isExchange({ code: 'EXA-UP03', name: 'x' })).toBe(true);
    expect(isExchange({ code: 'UP3', name: 'x' })).toBe(true);
    expect(isExchange({ code: 'EBC-X', name: 'Uznaný předmět ze zahraničí' })).toBe(true);
    expect(isExchange({ code: 'EBC-UPR', name: 'Účetní praxe' })).toBe(false);
  });

  it("gives the first code and the last one's differing tail", () => {
    expect(
      exchangeRange([{ code: 'EXA-UP05' }, { code: 'EXA-UP03' }, { code: 'EXA-UP04' }])
    ).toEqual({ first: 'EXA-UP03', last: '05' });
    expect(exchangeRange([{ code: 'UP3' }])).toEqual({ first: 'UP3', last: null });
  });
});

describe('specializaceOf', () => {
  it('reads a specializace sub-plan, and only one that says so', () => {
    expect(specializaceOf(['ZNDASU Specializace Datová analýza'])).toBe('Datová analýza');
    expect(specializaceOf(['ZBOI Zaměření pro Otevřenou informatiku'])).toBeNull();
    expect(specializaceOf([])).toBeNull();
  });
});

describe('zameraniApplies', () => {
  it('never opens the zaměření chooser over a specializace sub-plan', () => {
    expect(zameraniApplies({ subPlan: true }, true, 'Datová analýza')).toBe(false);
    expect(zameraniApplies({ subPlan: true }, true, null)).toBe(true);
    expect(zameraniApplies({ subPlan: false }, true, 'Datová analýza')).toBe(true);
    expect(zameraniApplies({ subPlan: true }, false, null)).toBe(false);
  });
});
