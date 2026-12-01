import { beforeEach, describe, expect, it, vi } from 'vitest';

// The four origin checks read the installed school, still by exact match. Each
// case loads a fresh module graph with its own installed school.
async function load(id: 'mendelu' | 'czu') {
  vi.resetModules();
  const school = await import('../school');
  school.installSchool(id);
  return {
    host: await import('../trustedOrigin'),
    proxy: await import('../../api/proxy/trustedOrigin'),
    content: await import('../../injector/isMendeluUrl'),
    phone: await import('../../api/capacitorTransport'),
  };
}

const CZU = 'https://is.czu.cz';
const MENDELU = 'https://is.mendelu.cz';

describe('origin checks at another school (is.czu.cz)', () => {
  let m: Awaited<ReturnType<typeof load>>;
  beforeEach(async () => {
    m = await load('czu');
  });

  it("trust that school's IS, exactly", () => {
    expect(m.host.isTrustedHostOrigin(CZU, false)).toBe(true);
    expect(m.proxy.isTrustedProxyOrigin(CZU, 'extension', 'chrome-extension://x')).toBe(true);
    expect(m.content.isIsMendeluUrl(`${CZU}/auth/student/studium.pl`)).toBe(true);
    expect(() => m.phone.assertIsOrigin(`${CZU}/auth/`)).not.toThrow();
    expect(() => m.phone.assertIsOrigin('/auth/')).not.toThrow();
  });

  it('trust no other school, and no look-alike', () => {
    for (const origin of [MENDELU, `${CZU}.evil.example`, 'https://evil.is.czu.cz']) {
      expect(m.host.isTrustedHostOrigin(origin, false), origin).toBe(false);
      expect(m.proxy.isTrustedProxyOrigin(origin, 'extension', 'x'), origin).toBe(false);
      expect(m.content.isIsMendeluUrl(`${origin}/auth/`), origin).toBe(false);
      expect(() => m.phone.assertIsOrigin(`${origin}/auth/`), origin).toThrow(/refusing/);
    }
  });
});

describe('a spoofed ?school=mendelu iframe inside an is.czu.cz page', () => {
  it('rejects its real parent: it fails closed', async () => {
    // What the frame installs from the spoofed parameter (the parsing itself:
    // src/test/guards/schoolIsInstalledFirst.test.ts).
    const m = await load('mendelu');
    expect(m.host.isTrustedHostOrigin(CZU, false)).toBe(false);
    expect(m.proxy.isTrustedProxyOrigin(CZU, 'extension', 'chrome-extension://x')).toBe(false);
  });
});

describe('MENDELU', () => {
  it('keeps trusting is.mendelu.cz and nothing else', async () => {
    const m = await load('mendelu');
    expect(m.host.isTrustedHostOrigin(MENDELU, false)).toBe(true);
    expect(m.proxy.isTrustedProxyOrigin(MENDELU, 'extension', 'x')).toBe(true);
    expect(m.content.isIsMendeluUrl(`${MENDELU}/auth/`)).toBe(true);
    expect(() => m.phone.assertIsOrigin(`${MENDELU}/auth/`)).not.toThrow();
    expect(m.host.isTrustedHostOrigin(CZU, false)).toBe(false);
  });
});
