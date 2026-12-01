import { useCallback, useRef, useState } from 'react';
import { preparePage, type PreparedPage, type PrepareResult } from '../../api/sendPage/preparePage';
import type { IsPageId } from '../../types/messages/base';

type Failure = Extract<PrepareResult, { ok: false }>['reason'];

export type SendPageState =
  | { status: 'idle' }
  | { status: 'preparing' }
  | { status: 'ready'; prepared: PreparedPage }
  | { status: 'failed'; reason: Failure };

/**
 * Fetching and cleaning one IS page, started by the student's tap (never on
 * render). A newer start or a reset makes an older result stale, so a slow
 * fetch cannot bring back a page the student already cancelled.
 */
export function useSendPage(page: IsPageId | null, folderUrl?: string) {
  const [state, setState] = useState<SendPageState>({ status: 'idle' });
  const latest = useRef(0);

  const start = useCallback(async () => {
    if (!page) return;
    const mine = ++latest.current;
    setState({ status: 'preparing' });
    const r = await preparePage(page, folderUrl);
    if (mine !== latest.current) return;
    setState(
      r.ok ? { status: 'ready', prepared: r.prepared } : { status: 'failed', reason: r.reason }
    );
  }, [page, folderUrl]);

  const reset = useCallback(() => {
    latest.current++;
    setState({ status: 'idle' });
  }, []);

  return { state, start, reset };
}
