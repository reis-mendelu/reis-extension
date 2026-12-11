import { describe, it, expect } from 'vitest';
import { planHeading } from '../planHeading';

describe('planHeading', () => {
  it("keeps IS's own heading when the plan page printed one", () => {
    expect(planHeading('B-OI - ZS 2025/2026', 'B-OI', 'ZS 2025/2026')).toBe('B-OI - ZS 2025/2026');
  });

  it('builds it from the programme and semester when the page printed none (Tonda, Finance)', () => {
    expect(planHeading('Study Plan', 'B-FIN', 'ZS 2025/2026')).toBe('B-FIN - ZS 2025/2026');
  });

  it('the programme alone when the semester is unknown', () => {
    expect(planHeading('Study Plan', 'B-FIN', null)).toBe('B-FIN');
  });

  it('null when neither the page nor IS named the programme (ČZU, VŠE)', () => {
    expect(planHeading('Study Plan', null, 'ZS 2025/2026')).toBeNull();
    expect(planHeading(null, null, null)).toBeNull();
  });
});
