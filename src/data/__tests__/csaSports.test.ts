import { describe, expect, it } from 'vitest';
import {
  CSA_CREDIT_CODES,
  CSA_SPORTS,
  csaSportByCode,
  isCsaCode,
  sportsOffered,
} from '../csaSports';

// The catalogue, Předměty dle pracovišť, faculty "Centrum sportovních aktivit"
// (fakulta=43980932), 2026/2027, read 2026-12-09: 38 codes.
const CATALOGUE = (
  'BAD BAS BĚH BDF BOX CAP CUR FTB FLO FUT KBX KIBL KOP KRV KRT PAD PRT PTZ PIL PLA ' +
  'POS PWY ZBROJ KRED KRED2 SAL LEZ STRD SAC TAIC TRX UBL UFL UVL VES VOL1 YOG YOT'
).split(' ');

describe('CSA sports table', () => {
  it('holds every catalogue code exactly once: the sports plus the two credit subjects', () => {
    const codes = [...CSA_SPORTS.map((s) => s.code), ...CSA_CREDIT_CODES];
    expect(new Set(codes).size).toBe(codes.length);
    expect([...codes].sort()).toEqual([...CATALOGUE].sort());
  });

  it('offers 35 sports in LS (YOT is winter only) and 33 in ZS (CUR, PAD, POS are summer only)', () => {
    expect(sportsOffered('LS').map((s) => s.code)).not.toContain('YOT');
    expect(sportsOffered('LS')).toHaveLength(35);
    const zs = sportsOffered('ZS').map((s) => s.code);
    expect(zs).toHaveLength(33);
    for (const code of ['CUR', 'PAD', 'POS']) expect(zs).not.toContain(code);
  });

  it('Posilovna never carries the credit and always costs the gym fee', () => {
    const pos = csaSportByCode('POS');
    expect(pos?.carriesCredit).toBe(false);
    expect(pos?.fee).toBe('gym');
    expect(CSA_SPORTS.filter((s) => !s.carriesCredit).map((s) => s.code)).toEqual(['POS']);
  });

  it('groups the sports by where CSA says they take place', () => {
    const at = (place: string) =>
      CSA_SPORTS.filter((s) => s.place === place)
        .map((s) => s.code)
        .sort();
    expect(at('areal')).toEqual(['FTB', 'KRT', 'PIL', 'POS', 'PWY', 'STRD', 'TAIC']);
    expect(at('vodova')).toEqual(['BAS', 'FLO', 'FUT', 'VOL1']);
    expect(at('tesla')).toEqual(['KOP', 'PLA']);
    expect(csaSportByCode('BAD')?.venue).toBe('viktoria');
    expect(csaSportByCode('SAL')?.venue).toBe('lednice');
  });

  it("links every sport to a page on CSA's own website", () => {
    for (const s of CSA_SPORTS) expect(s.url).toMatch(/^https:\/\/csa\.mendelu\.cz\/\d+$/);
  });

  it('knows a CSA code whatever the Unicode form, and only CSA codes', () => {
    expect(isCsaCode('BĚH'.normalize('NFD'))).toBe(true);
    expect(isCsaCode('KRED2')).toBe(true);
    expect(isCsaCode('EBC-ALG')).toBe(false);
    expect(isCsaCode('BOSU')).toBe(false);
  });
});
