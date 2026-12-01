// Attach an uploaded build to its App Store version and submit it for review —
// the sequence that was run by hand through the ASC REST API on 2026-10-11,
// made safe to run unattended:
//
//  * a re-run is harmless: a version already waiting/in review/live is reported,
//    never touched;
//  * another version in an editable state blocks (only one can be edited at a
//    time) and is named, rather than being overwritten;
//  * the attached build is READ BACK and compared — the build picker's stale
//    default is the classic way an old binary ships under new notes;
//  * a dry run does every read and validation and writes nothing.
//
// The HTTP client is injected so the sequence is testable without Apple.

import { listOf, oneOf, type AscHttp, type AscResource } from './ascJson';
import { BLOCKING, DONE, listAll, versionsPath } from './iosSubmitState';

export type { AscHttp } from './ascJson';
export { submittedVersionState } from './iosSubmitState';

export interface SubmitArgs {
  asc: AscHttp;
  appId: string;
  /** Marketing version, x.y.z. */
  version: string;
  /** Czech "What's new". */
  notes: string;
  dryRun: boolean;
  sleep?: (ms: number) => Promise<void>;
  maxPolls?: number;
}

export interface SubmitResult {
  status: 'submitted' | 'already-submitted' | 'dry-run-ok';
  detail: string;
}

async function waitForBuild(a: SubmitArgs): Promise<string> {
  const sleep = a.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
  const polls = a.maxPolls ?? 40;
  let last = 'none';
  for (let i = 0; i < polls; i++) {
    const { data } = await a.asc(
      'GET',
      `/v1/builds?filter[app]=${a.appId}&filter[preReleaseVersion.version]=${a.version}` +
        '&sort=-uploadedDate&fields[builds]=version,processingState&limit=5'
    );
    const b = listOf(data)[0];
    if (b?.attributes?.processingState === 'VALID') return b.id as string;
    last = b ? `${b.attributes?.version} is ${b.attributes?.processingState}` : 'none';
    if (i < polls - 1) await sleep(15_000);
  }
  throw new Error(
    last === 'none'
      ? `No build for ${a.version} in App Store Connect.`
      : `Build for ${a.version} never became VALID (${last}).`
  );
}

export async function submitIosVersion(a: SubmitArgs): Promise<SubmitResult> {
  let buildId: string | undefined;
  let noBuild: string | undefined;
  try {
    buildId = await waitForBuild(a.dryRun ? { ...a, maxPolls: 1 } : a);
  } catch (err) {
    // A dry run on a PR runs before any upload for that version exists; that is
    // the expected state, not a failure. It still checks the blockers below,
    // which is what would stop the real submit. A real run still fails.
    if (!(a.dryRun && err instanceof Error && err.message.startsWith('No build'))) throw err;
    noBuild = err.message;
  }
  const rows = await listAll(a.asc, versionsPath(a.appId));
  const stateOf = (r: AscResource) => r.attributes?.appStoreState ?? '';
  const mine = rows.find((r) => r.attributes?.versionString === a.version);
  const blocker = rows.find(
    (r) => r.attributes?.versionString !== a.version && BLOCKING.includes(stateOf(r))
  );
  if (blocker) {
    throw new Error(
      `${blocker.attributes?.versionString} is ${stateOf(blocker)}; only one version ` +
        `can be edited at a time. Resolve it in App Store Connect, then re-run.`
    );
  }
  if (mine && DONE.includes(stateOf(mine))) {
    return { status: 'already-submitted', detail: `${a.version} is ${stateOf(mine)}` };
  }
  if (a.dryRun) {
    const build = buildId ? `build ${buildId} is VALID` : `${noBuild} (expected before the upload)`;
    return {
      status: 'dry-run-ok',
      detail: `${build}; ${a.version} ${mine ? 'exists' : 'would be created'}; nothing written`,
    };
  }
  if (!buildId) throw new Error(noBuild ?? `No build for ${a.version} in App Store Connect.`);

  let versionId = mine?.id;
  if (!versionId) {
    const created = await a.asc('POST', '/v1/appStoreVersions', {
      data: {
        type: 'appStoreVersions',
        attributes: { platform: 'IOS', versionString: a.version, releaseType: 'AFTER_APPROVAL' },
        relationships: { app: { data: { type: 'apps', id: a.appId } } },
      },
    });
    versionId = oneOf(created.data)?.id;
    if (!versionId) throw new Error('App Store Connect returned no id for the new version.');
  }

  const locs = await a.asc('GET', `/v1/appStoreVersions/${versionId}/appStoreVersionLocalizations`);
  const cs = listOf(locs.data).find((l) => l.attributes?.locale === 'cs');
  if (!cs) throw new Error('The version has no Czech (cs) localization to file the notes on.');
  await a.asc('PATCH', `/v1/appStoreVersionLocalizations/${cs.id}`, {
    data: {
      type: 'appStoreVersionLocalizations',
      id: cs.id,
      attributes: { whatsNew: a.notes },
    },
  });

  await a.asc('PATCH', `/v1/appStoreVersions/${versionId}/relationships/build`, {
    data: { type: 'builds', id: buildId },
  });
  const attached = await a.asc('GET', `/v1/appStoreVersions/${versionId}/build`);
  const attachedId = oneOf(attached.data)?.id;
  if (attachedId !== buildId) {
    throw new Error(
      `Attached build is ${attachedId}, not the uploaded ${buildId}. Not submitting.`
    );
  }

  const open = await a.asc(
    'GET',
    `/v1/reviewSubmissions?filter[app]=${a.appId}&filter[platform]=IOS&filter[state]=READY_FOR_REVIEW`
  );
  let submissionId: string | undefined = listOf(open.data)[0]?.id;
  if (!submissionId) {
    const made = await a.asc('POST', '/v1/reviewSubmissions', {
      data: {
        type: 'reviewSubmissions',
        attributes: { platform: 'IOS' },
        relationships: { app: { data: { type: 'apps', id: a.appId } } },
      },
    });
    submissionId = oneOf(made.data)?.id;
    if (!submissionId)
      throw new Error('App Store Connect returned no id for the review submission.');
  }
  // A run that died after adding the item but before submitting leaves it on
  // this submission; adding it again would fail as a duplicate.
  const items = await listAll(a.asc, `/v1/reviewSubmissions/${submissionId}/items?limit=50`);
  const isMine = (i: AscResource) => i.relationships?.appStoreVersion?.data?.id === versionId;
  // Submitting sends EVERYTHING on the submission to Apple. Something else on it
  // (another version, an in-app purchase) is not ours to ship: stop and say so.
  // The first Podpořit reIS products therefore go to review by hand, with the
  // version, in App Store Connect (docs/release-pipeline.md, "What it does not do").
  if (items.some((i) => !isMine(i))) {
    throw new Error(
      `Review submission ${submissionId} already holds items that are not ${a.version}. ` +
        'Not submitting them with this release; remove them in App Store Connect and re-run.'
    );
  }
  const hasItem = items.some(isMine);
  if (!hasItem) {
    await a.asc('POST', '/v1/reviewSubmissionItems', {
      data: {
        type: 'reviewSubmissionItems',
        relationships: {
          reviewSubmission: { data: { type: 'reviewSubmissions', id: submissionId } },
          appStoreVersion: { data: { type: 'appStoreVersions', id: versionId } },
        },
      },
    });
  }
  const done = await a.asc('PATCH', `/v1/reviewSubmissions/${submissionId}`, {
    data: { type: 'reviewSubmissions', id: submissionId, attributes: { submitted: true } },
  });
  const state = oneOf(done.data)?.attributes?.state;
  if (state !== 'WAITING_FOR_REVIEW') {
    throw new Error(`Submission ended in ${state}, expected WAITING_FOR_REVIEW.`);
  }
  return { status: 'submitted', detail: `${a.version} (build ${buildId}) is WAITING_FOR_REVIEW` };
}
