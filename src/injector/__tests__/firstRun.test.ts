import { afterEach, describe, expect, it } from 'vitest';
import { claimFirstRun, releaseFirstRun } from '../firstRun';

describe('claimFirstRun', () => {
  afterEach(releaseFirstRun);

  it('lets the content script start once per page', () => {
    expect(claimFirstRun()).toBe(true);
    expect(claimFirstRun()).toBe(false);
  });

  it('starts again after a hot reload releases it', () => {
    claimFirstRun();
    releaseFirstRun();
    expect(claimFirstRun()).toBe(true);
  });
});
