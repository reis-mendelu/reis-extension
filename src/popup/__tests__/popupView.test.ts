import { describe, expect, it } from 'vitest';
import { isSchoolOn, popupView } from '../popupView';

const VSE = 'https://insis.vse.cz/*';
const none = { tabUrl: null, grantedOrigins: [], seenSchool: null };

describe('the popup knows the school', () => {
  it('from the IS tab in front, when reIS runs there', () => {
    expect(popupView({ ...none, tabUrl: 'https://is.mendelu.cz/auth/' })).toEqual({
      kind: 'open',
      school: 'mendelu',
    });
    expect(
      popupView({ ...none, tabUrl: 'https://insis.vse.cz/auth/', grantedOrigins: [VSE] })
    ).toEqual({ kind: 'open', school: 'vse' });
  });

  it('from where the content script last ran, on any other page', () => {
    expect(popupView({ ...none, seenSchool: 'mendelu' })).toEqual({
      kind: 'open',
      school: 'mendelu',
    });
  });

  it('from a granted school when the content script has not run there yet', () => {
    expect(popupView({ ...none, grantedOrigins: [VSE] })).toEqual({ kind: 'open', school: 'vse' });
  });

  it('the IS tab in front wins over the last school', () => {
    expect(
      popupView({
        tabUrl: 'https://insis.vse.cz/auth/',
        grantedOrigins: [VSE],
        seenSchool: 'mendelu',
      })
    ).toEqual({ kind: 'open', school: 'vse' });
  });
});

describe('the picker', () => {
  it('is preselected from the tab when reIS is not on at that school', () => {
    expect(popupView({ ...none, tabUrl: 'https://is.czu.cz/auth/', seenSchool: 'mendelu' })).toEqual(
      { kind: 'pick', preselected: 'czu' }
    );
  });

  it('starts on MENDELU when nothing is known, so the main button still works in one click', () => {
    expect(popupView({ ...none, tabUrl: 'https://www.google.com/' })).toEqual({
      kind: 'pick',
      preselected: 'mendelu',
    });
  });

  it('does not trust a remembered school whose permission was revoked', () => {
    expect(popupView({ ...none, seenSchool: 'vse' })).toEqual({
      kind: 'pick',
      preselected: 'vse',
    });
  });
});

describe('isSchoolOn', () => {
  it('MENDELU is always on: its host is required', () => {
    expect(isSchoolOn('mendelu', [])).toBe(true);
  });
  it('another school is on only once its host is granted', () => {
    expect(isSchoolOn('vse', [])).toBe(false);
    expect(isSchoolOn('vse', [VSE])).toBe(true);
  });
});
