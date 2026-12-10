import type { ReactNode, Ref } from 'react';

/**
 * One Novinky row on both trees, every kind of row: an IS deadline, a society
 * post, an IS notice. Shaped after Teams' activity feed (Dominik, 10 Dec 2026):
 * a 40px mark, the title over one muted line, the time on the right, nothing
 * else. Unread is the bold title and the green dot in the gutter; a row about
 * a date still ahead keeps that date on the right in green after it is read.
 * Rows are flush and divided by a hairline, not cards: the earlier cards, four
 * icon tints, pill badges and a third meta line were "too many elements".
 */
export function NovinkyRow({
  mark,
  title,
  body,
  right,
  upcoming,
  unread,
  onClick,
  href,
  expanded,
  rowRef,
  children,
}: {
  /** A 40px square: a society's logo, or the row's icon in a neutral tile (NovinkyIcon). */
  mark: ReactNode;
  title: string;
  body: ReactNode;
  /** The arrival ("2 h", "Včera") or, with `upcoming`, the date ahead ("Zítra · 8:00"). */
  right: string | null;
  upcoming?: boolean;
  unread: boolean;
  /** Without `onClick` or `href` the row is still: nothing to open. */
  onClick?: () => void;
  href?: string;
  /** Set on a row that unfolds in place (an IS notice). */
  expanded?: boolean;
  /** For the society view counter, which counts a row once it is on screen. */
  rowRef?: Ref<HTMLLIElement>;
  /** What unfolds under the row. */
  children?: ReactNode;
}) {
  const content = (
    <>
      <span className="flex w-2 flex-shrink-0 justify-center" aria-hidden>
        {unread && <span className="h-2 w-2 rounded-full bg-primary" />}
      </span>
      {mark}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex items-baseline gap-2">
          <span
            className={`min-w-0 flex-1 truncate text-md text-base-content ${unread ? 'font-bold' : 'font-normal'}`}
          >
            {title}
          </span>
          {right && (
            <span
              className={`flex-shrink-0 whitespace-nowrap text-2sm ${upcoming ? `text-[var(--tone-primary)] ${unread ? 'font-bold' : 'font-semibold'}` : 'text-base-content/60'}`}
            >
              {right}
            </span>
          )}
        </span>
        <span className="truncate text-2sm text-base-content/60">{body}</span>
      </span>
    </>
  );
  const shell = 'flex w-full items-center gap-2.5 py-3 pl-1.5 pr-4 text-left';
  const active = 'transition-colors hover:bg-base-200';
  const row = href ? (
    <a href={href} target="_blank" rel="noreferrer" className={`${shell} ${active}`}>
      {content}
    </a>
  ) : onClick ? (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={expanded}
      className={`${shell} ${active}`}
    >
      {content}
    </button>
  ) : (
    <div className={shell}>{content}</div>
  );
  return (
    <li
      ref={rowRef}
      className="border-b border-base-content/10 last:border-b-0"
      data-unread={unread || undefined}
    >
      {row}
      {children}
    </li>
  );
}

/** The row's icon in the one neutral tile every IS row uses. */
export function NovinkyIcon({ children }: { children: ReactNode }) {
  return (
    <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-base-content/10 text-base-content/75">
      {children}
    </span>
  );
}
