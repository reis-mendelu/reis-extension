import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { useAppStore } from '../../../../../store/useAppStore';
import { ProfileIdentity } from '../ProfileIdentity';

vi.mock('../../../../../hooks/data/usePersonPhoto', () => ({
  usePersonPhoto: () => 'data:image/png;base64,AAAA',
}));

/**
 * Holding the own photo drew a square around the round avatar on iOS
 * (Dominik, 2026-12-11). The tap highlight, the focus outline and the image
 * preview all follow the box, so the avatar turns each of them off.
 */
describe('ProfileIdentity, the photo stays round when held', () => {
  beforeEach(() => {
    useAppStore.setState({ fullName: 'Tonda Novák', studentId: '123456', adminRole: null });
  });

  it('no tap highlight, no outline, no callout on the photo button', () => {
    render(<ProfileIdentity />);
    const button = screen.getByRole('button', { name: /./, hidden: false });
    for (const cls of [
      'rounded-full',
      'outline-none',
      '[-webkit-tap-highlight-color:transparent]',
      '[-webkit-touch-callout:none]',
    ])
      expect(button.className).toContain(cls);
    const img = button.querySelector('img')!;
    expect(img.getAttribute('draggable')).toBe('false');
    expect(img.className).toContain('rounded-full');
  });
});
