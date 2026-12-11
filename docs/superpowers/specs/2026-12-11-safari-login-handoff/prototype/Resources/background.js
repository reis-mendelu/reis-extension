// The only part that can read UISAuth (HttpOnly) and the only part that talks
// to the app. The token goes to the native handler and nowhere else; the URL
// that brings the student back to reIS carries only the nonce.

const IS_URL = 'https://is.mendelu.cz/';
const COOKIE = 'UISAuth';
const ARM_TTL_MS = 10 * 60 * 1000;
const NONCE = /^[A-Za-z0-9_-]{16,64}$/;

async function readCookie() {
  return browser.cookies.get({ url: IS_URL, name: COOKIE });
}

async function onArm(nonce) {
  if (!NONCE.test(nonce)) return { ok: false };
  await browser.storage.local.set({ armed: { nonce, at: Date.now() } });
  return { ok: true };
}

async function onLoggedIn() {
  const { armed } = await browser.storage.local.get('armed');
  // Not asked by reIS, or asked too long ago: a student browsing IS in Safari
  // is never signed in to the app behind their back.
  if (!armed || Date.now() - armed.at > ARM_TTL_MS) return {};
  await browser.storage.local.remove('armed');

  const c = await readCookie();
  if (!c) return {};
  const reply = await browser.runtime.sendNativeMessage('application.id', {
    type: 'handoff',
    nonce: armed.nonce,
    token: c.value,
  });
  if (!reply || reply.ok !== true) return {};
  return { returnUrl: `reis://login-done?n=${encodeURIComponent(armed.nonce)}` };
}

async function onProbe() {
  const c = await readCookie();
  let native = 'neodpověděla';
  try {
    const r = await browser.runtime.sendNativeMessage('application.id', { type: 'ping' });
    native = r && r.ok ? 'funguje' : 'odpověděla chybou';
  } catch (e) {
    native = `chyba (${e && e.message ? e.message : e})`;
  }
  return c
    ? { found: true, httpOnly: c.httpOnly, length: c.value.length, native }
    : { found: false, native };
}

browser.runtime.onMessage.addListener((msg) => {
  if (!msg || typeof msg.type !== 'string') return undefined;
  if (msg.type === 'arm') return onArm(msg.nonce);
  if (msg.type === 'loggedIn') return onLoggedIn();
  if (msg.type === 'probe') return onProbe();
  return undefined;
});
