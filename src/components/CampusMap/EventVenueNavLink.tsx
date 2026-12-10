import type { ReactNode } from 'react';
import { openExternal } from '../../mobile/openExternal';
import { getPlatform } from '../../platform';
import { openVenue } from '../../mobile/openVenue';
import { logError } from '../../utils/reportError';
import { venueMapUrl } from '../../utils/venueMapUrl';

/**
 * Hands a place in town to a maps app, so the student can navigate there.
 * coord is [lng, lat]; every maps URL wants lat,lng, and venueMapUrl does
 * that swap. EventVenueLine uses it for the venue's name on the map's own
 * card, and for the arrow beside the name on a card over the calendar.
 */
export function EventVenueNavLink({
  coord,
  venueName,
  className,
  ariaLabel,
  children,
}: {
  coord: [number, number];
  venueName: string;
  className: string;
  ariaLabel?: string;
  children: ReactNode;
}) {
  return (
    <a
      // The href stays the WEB url so the desktop, a middle-click and
      // "copy link address" all keep working. The tap is intercepted
      // on Capacitor, where a native scheme is what actually reaches
      // the Maps app — see mobile/openVenue.
      href={venueMapUrl(coord, venueName, 'web')}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={ariaLabel}
      // Tells the global external-link handler to keep its hands off:
      // it runs in the capture phase, so preventing the default below
      // is too late to stop it and the venue opened twice. See
      // `externalHrefFromClick`.
      data-native-open="true"
      onClick={(e) => {
        if (getPlatform().kind !== 'capacitor') return;
        e.preventDefault();
        // The default is already suppressed, so a rejection here — a
        // failed lazy `@capacitor/core` import is the realistic one —
        // would leave the tap doing nothing at all. Fall back to the
        // web URL, which is what the anchor would have done.
        void openVenue(coord, venueName).catch((err) => {
          logError('EventVenueLine.openVenue', err);
          // openExternal rejects too (DemoModeError in demo mode); route it
          // through logError like the app-wide handler does, not unhandled.
          void openExternal(venueMapUrl(coord, venueName, 'web')).catch((e) =>
            logError('EventVenueLine.openExternal', e)
          );
        });
      }}
      className={className}
    >
      {children}
    </a>
  );
}
