import type { ReactNode } from 'react';

/** The bottom bar's frame: its lines on the left, its buttons on the right. */
export function Bar({
  lines,
  children,
  stacked,
}: {
  lines: ReactNode;
  children: ReactNode;
  /** Two buttons: the text above them, so neither squeezes it into four lines. */
  stacked?: boolean;
}) {
  return (
    <div className="border-t border-base-content/10 bg-base-100 px-4 pb-[calc(0.75rem_+_var(--safe-bottom,0px))] pt-3">
      <div
        className={`mx-auto flex max-w-2xl gap-2 ${stacked ? 'flex-col md:flex-row md:items-center' : 'items-center'}`}
      >
        <div className="min-w-0 flex-1">{lines}</div>
        {stacked ? (
          <div className="flex gap-2 [&>*]:whitespace-nowrap [&>*:first-child]:flex-[3] [&>*:last-child]:flex-[2] md:[&>*]:flex-none">
            {children}
          </div>
        ) : (
          children
        )}
      </div>
    </div>
  );
}
