import { describe, expect, it } from 'vitest';
import { POPUP_COUNT_MESSAGE, popupCountRequest } from '../popupCounts';

const ID = 'abc';
const ORIGIN = 'chrome-extension://abc/';
const popup = { id: ID, url: `${ORIGIN}popup.html` };
const msg = (over: Record<string, unknown> = {}) => ({
  type: POPUP_COUNT_MESSAGE,
  signal: 'popup_open_is',
  school: 'vse',
  ...over,
});

describe('popupCountRequest', () => {
  it("accepts the popup's own count", () => {
    expect(popupCountRequest(msg(), popup, ID, ORIGIN)).toEqual({
      signal: 'popup_open_is',
      school: 'vse',
    });
  });

  it('refuses any sender but the popup page: a content script has the same id', () => {
    expect(
      popupCountRequest(msg(), { id: ID, url: 'https://is.mendelu.cz/auth/' }, ID, ORIGIN)
    ).toBeNull();
    expect(popupCountRequest(msg(), { id: 'other', url: popup.url }, ID, ORIGIN)).toBeNull();
    expect(popupCountRequest(msg(), { id: ID, url: `${ORIGIN}main.html` }, ID, ORIGIN)).toBeNull();
  });

  it("refuses any label but the popup's two, and an unknown school", () => {
    expect(popupCountRequest(msg({ signal: 'school_enabled' }), popup, ID, ORIGIN)).toBeNull();
    expect(popupCountRequest(msg({ school: '__proto__' }), popup, ID, ORIGIN)).toBeNull();
    expect(popupCountRequest(msg({ type: 'REIS_BG_FETCH' }), popup, ID, ORIGIN)).toBeNull();
    expect(popupCountRequest(null, popup, ID, ORIGIN)).toBeNull();
  });
});
