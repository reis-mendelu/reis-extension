import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, fireEvent, cleanup } from '@testing-library/react';
import { useEscapeLayer } from '../useEscapeLayer';
import { useAppStore } from '../../../store/useAppStore';
import { CustomEventModal } from '../../../components/CustomEventModal';

/** What the overlay opens over — a drawer, a sheet or a panel: a layer under it. */
function Under({ onClose }: { onClose: () => void }) {
  useEscapeLayer(true, onClose);
  return null;
}

const escape = () => fireEvent.keyDown(document, { key: 'Escape' });

/**
 * Overlays that used to answer Escape with their own listener, without keeping
 * the key, so one press closed them AND the drawer or sheet under them. They
 * are Escape layers now: the one opened last closes, alone.
 */
describe('overlays with their own Escape are layers', () => {
  let under: () => void;
  beforeEach(() => {
    under = vi.fn();
    useAppStore.setState({ language: 'cz' } as never);
  });
  afterEach(cleanup);

  it('CustomEventModal: the editor closes, what is under it stays', () => {
    const onClose = vi.fn();
    render(
      <>
        <Under onClose={under} />
        <CustomEventModal
          mode="create"
          initialDate="20261026"
          onSave={() => {}}
          onClose={onClose}
        />
      </>
    );
    escape();
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(under).not.toHaveBeenCalled();
  });
});
