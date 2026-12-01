import { useState } from 'react';
import { useAppStore } from '../../store/useAppStore';
import { readPhoneViewport } from '../../hooks/ui/usePhoneViewport';
import { useSendPage } from '../SendPage/useSendPage';
import { reportPage } from './reportPage';

function phoneTreeMounted(): boolean {
  try {
    return readPhoneViewport();
  } catch {
    // No platform installed: not the phone app.
    return false;
  }
}

/**
 * The Chyba form's IS-page attachment (UIS spec §5.1): which page it offers,
 * read once per form like the prefill, and whether it is ticked, loading or
 * ready. The page is decided by the tree that is mounted, not by the sheet's
 * look: a native iPad runs the phone tree at a width the sheet calls wide.
 */
export function useReportPage(isBug: boolean) {
  const [page] = useState(() => reportPage(useAppStore.getState(), phoneTreeMounted()));
  const send = useSendPage(page);
  const [checked, setChecked] = useState(false);
  const ready = isBug && checked && send.state.status === 'ready';
  return {
    page,
    state: send.state,
    checked,
    /** Ticked and ready: the page goes with the report (and Firefox asks for it). */
    ready,
    /** A ticked box whose page is still loading holds the send: what is sent is what was seen. */
    pending: isBug && checked && send.state.status === 'preparing',
    toggle: (on: boolean) => {
      setChecked(on);
      if (on) void send.start();
      else send.reset();
    },
    /** What submitSuggestion carries, or nothing. */
    draft: () =>
      ready && send.state.status === 'ready'
        ? {
            page: {
              name: send.state.prepared.page,
              gzipBase64: send.state.prepared.gzipBase64,
            },
          }
        : {},
  };
}
