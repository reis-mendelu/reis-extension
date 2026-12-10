import type { VenueGroup } from './eventHelpers';
import { parseEventDate } from './eventHelpers';
import { CATEGORY_COLOR } from '../../data/eventCategories';
import { eventEmojiSrc } from '../../data/eventEmoji';

/** The chosen pin's face, and how far its tip reaches below the face's centre
 *  (half the diagonal of the rotated square that makes the tip). */
const PIN_SELECTED_PX = 42;
const PIN_TIP_PX = Math.round((PIN_SELECTED_PX / 2) * Math.SQRT2);

interface EventPinProps {
  group: VenueGroup;
  x: number; // centre screen x (container px) = exact coordinate
  y: number; // centre screen y
  selected: boolean;
  /** Floor view: the event's room is on a floor other than the one shown. */
  otherFloor?: boolean;
  floorLevel?: number | null;
  /** "3. floor", worded for the title and bubble: the badge alone is just a numeral. */
  floorLabel?: string;
  /** Another event is open: this pin steps back so the chosen one leads. */
  dimmed?: boolean;
  locale: string;
  onSelect: (id: string) => void;
}

// Exactly the Google-Maps place marker: a white circle with a lean light border
// and a soft lift shadow, carrying ONE real full-colour emoji (a bundled Twemoji
// SVG). The colour comes from the emoji itself, not a tint or coloured disc — and
// there is NO society ring/outline (society shows in the side list + hover bubble
// instead). No tail at rest; the circle centres on the venue (a chosen one
// becomes a pin with a tip, below). No badges or always-on
// label; the count/title only surface on hover. (x, y) is a Leaflet LAYER point:
// the button centres there, and `leaflet-zoom-animated` lets that transform
// transition with the basemap during a zoom.
export function EventPin({
  group,
  x,
  y,
  selected,
  otherFloor = false,
  floorLevel = null,
  floorLabel,
  dimmed = false,
  locale,
  onSelect,
}: EventPinProps) {
  const lead = group.events[0];
  const count = group.events.length;
  const emojiSrc = eventEmojiSrc(lead);
  const color = CATEGORY_COLOR[lead.category];
  const dateLabel = parseEventDate(lead.date).toLocaleDateString(locale, {
    day: 'numeric',
    month: 'short',
  });

  return (
    <button
      type="button"
      className="group pointer-events-auto absolute left-0 top-0 flex items-center justify-center leaflet-zoom-animated"
      // Chosen, the face lifts by the tip's length so the tip, not the face's
      // centre, stands on the coordinate; and it draws above its neighbours.
      style={{
        transform: `translate(${x}px, ${y}px) translate(-50%, -50%)${
          selected ? ` translateY(-${PIN_TIP_PX}px)` : ''
        }`,
        zIndex: selected ? 1 : undefined,
      }}
      title={floorLabel ? `${lead.title} · ${floorLabel}` : lead.title}
      aria-label={floorLabel ? `${lead.title} · ${floorLabel}` : undefined}
      data-other-floor={otherFloor ? 'true' : undefined}
      onClick={() => onSelect(lead.id)}
    >
      {/* White circle, lean border + lift shadow, real colour emoji inside.
          Chosen, it becomes a bigger map pin whose tip stands on the venue
          (option A, Dominik, 10 December 2026): a coloured ring round the
          circle read as an add-on, not as the place. The shape is a rotated
          layer of its own so the emoji and the hover bubble stay upright. */}
      <span
        className={`relative flex items-center justify-center ${
          selected ? '' : 'rounded-full bg-white transition-transform group-hover:scale-110'
        }`}
        style={{
          width: selected ? PIN_SELECTED_PX : 30,
          height: selected ? PIN_SELECTED_PX : 30,
          // A pin for a room on another floor is the same event, held back: it is
          // not where the plan under it says it is, and the badge says which floor.
          // Another event's pin steps back too while one is open (`dimmed`).
          opacity: (otherFloor ? 0.55 : 1) * (dimmed ? 0.6 : 1),
          ...(selected
            ? {}
            : { border: '1px solid rgba(0,0,0,0.12)', boxShadow: '0 1px 4px rgba(0,0,0,.28)' }),
        }}
      >
        {selected && (
          <>
            <span
              aria-hidden="true"
              data-testid="event-pin-marker"
              className="absolute inset-0 bg-white"
              style={{
                borderRadius: '50% 50% 50% 0',
                transform: 'rotate(-45deg)',
                border: '1px solid rgba(0,0,0,0.08)',
                boxShadow: '-2px 6px 12px rgba(0,0,0,.28)',
              }}
            />
            {/* Its shadow on the ground, under the tip. */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 h-[5px] w-[14px] -translate-x-1/2 rounded-full bg-black/25 blur-[1px]"
              style={{ top: PIN_SELECTED_PX / 2 + PIN_TIP_PX - 2 }}
            />
          </>
        )}
        <img
          src={emojiSrc}
          alt=""
          width={selected ? 24 : 18}
          height={selected ? 24 : 18}
          draggable={false}
          className="relative"
        />
        {otherFloor && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-neutral px-1 text-[9px] font-bold leading-none text-neutral-content"
          >
            {floorLevel ?? '?'}
          </span>
        )}

        {/* Sneak-peek bubble on hover (above the circle): title, date, "+N more". */}
        <span className="pointer-events-none absolute bottom-[40px] left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded-md bg-base-100 px-2 py-1 text-left text-base-content shadow-popover-heavy group-hover:block">
          <span className="block text-[11px] font-bold leading-tight">{lead.title}</span>
          <span className="block text-[10px] font-semibold leading-tight" style={{ color }}>
            {dateLabel}
            {lead.time ? ` · ${lead.time}` : ''}
            {count > 1 ? ` · +${count - 1}` : ''}
          </span>
          {floorLabel && (
            <span className="block text-[10px] font-semibold leading-tight text-base-content/70">
              {floorLabel}
            </span>
          )}
        </span>
      </span>
    </button>
  );
}
