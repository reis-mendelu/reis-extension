import { useState } from 'react';
import { eventEmojiSrc } from '../../data/eventEmoji';
import type { MapEvent } from '../../types/events';

/**
 * An event's poster (RE-007), in the two sizes the app shows it.
 *
 * `imageUrl` is only ever a URL into reIS's own public `event-posters` bucket
 * (mapEvents.ts builds it from a path). Lazy, and a poster that fails to load
 * falls back to what an event without one shows, so a broken file never leaves
 * an empty box.
 */

/** The square tile on list rows, the "Nejbližší" card and the peek band. */
export function EventThumb({
  event,
  className,
  emojiClassName,
}: {
  event: MapEvent;
  className: string;
  emojiClassName: string;
}) {
  // Keyed by the URL, not a flag: the peek band re-renders with another event.
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const failed = failedSrc === event.imageUrl;
  return (
    <span className={`flex-shrink-0 overflow-hidden ${className}`}>
      {event.imageUrl && !failed ? (
        <img
          src={event.imageUrl}
          alt=""
          loading="lazy"
          onError={() => setFailedSrc(event.imageUrl)}
          className="h-full w-full object-cover"
        />
      ) : (
        // A tint of the ink, not a base tone: the tile sits on the desktop
        // panel (base-100) AND on the phone's map sheet (base-200), and any
        // fixed base tone is invisible on one of them in one of the themes.
        <span className="flex h-full w-full items-center justify-center bg-base-content/5">
          <img src={eventEmojiSrc(event)} alt="" className={emojiClassName} />
        </span>
      )}
    </span>
  );
}

/**
 * The whole poster on top of the event card (mockup m7): full width, 4:5.
 * Capped at 55% of the screen (a 390pt phone still shows it whole) so the facts and "Do kalendáře" stay in reach;
 * where the cap bites it is letterboxed, never cropped, since a poster's text
 * runs to its edges. Nothing when there is no poster (or it failed): the card
 * then leads with the society logo, as it always has.
 */
export function EventPoster({
  event,
  alt,
  inPanel = false,
}: {
  event: MapEvent;
  alt: string;
  /**
   * In the iPad's rail, which itself stops at 55% of the screen: a 55vh
   * poster there filled the whole rail and pushed "Do kalendáře" and "Více
   * informací" out of it (Elijah's review). A third of the screen leaves both
   * in view.
   */
  inPanel?: boolean;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const failed = failedSrc === event.imageUrl;
  if (!event.imageUrl || failed) return null;
  return (
    <img
      src={event.imageUrl}
      alt={alt}
      loading="lazy"
      onError={() => setFailedSrc(event.imageUrl)}
      data-testid="event-poster"
      className={`aspect-[4/5] w-full bg-base-content/5 object-contain ${inPanel ? 'max-h-[32vh]' : 'max-h-[55vh]'}`}
    />
  );
}
