// Runs on is.mendelu.cz pages only. It never sees the session cookie: UISAuth
// is HttpOnly, so only the background's cookies API can read it.
//
//   ?reis_handoff=<nonce>  on the login page: reIS asked for a hand-off.
//   ?reis_probe=1          on any page: show what the cookies API can see.
//   any /auth/ page        logged in: if armed, hand off and return to reIS.

const params = new URLSearchParams(location.search);

function banner(text) {
  const el = document.createElement('div');
  el.textContent = text;
  el.style.cssText =
    'position:fixed;left:8px;right:8px;top:8px;z-index:99999;padding:12px;' +
    'background:#111;color:#fff;font:14px -apple-system,sans-serif;border-radius:10px';
  document.body.appendChild(el);
}

async function main() {
  const nonce = params.get('reis_handoff');
  if (nonce) {
    await browser.runtime.sendMessage({ type: 'arm', nonce });
    return;
  }

  if (params.get('reis_probe') === '1') {
    const r = await browser.runtime.sendMessage({ type: 'probe' });
    banner(
      `reIS probe: UISAuth ${r.found ? 'VIDITELNÁ' : 'NEVIDITELNÁ'}` +
        (r.found ? `, httpOnly=${r.httpOnly}, délka=${r.length}` : '') +
        `, nativní zpráva: ${r.native}`
    );
    return;
  }

  if (location.pathname.startsWith('/auth/')) {
    const r = await browser.runtime.sendMessage({ type: 'loggedIn' });
    if (r && r.returnUrl) location.href = r.returnUrl;
  }
}

main().catch((e) => banner(`reIS: ${e && e.message ? e.message : e}`));
