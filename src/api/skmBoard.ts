export const clean = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();

/** The text of a notice board, one entry per `<br>`/paragraph/line. */
export function boardLines(board: Element): string[] {
  const copy = board.cloneNode(true) as Element;
  copy.querySelectorAll('br').forEach((br) => br.replaceWith('\n'));
  copy.querySelectorAll('p').forEach((p) => p.append('\n'));
  return (copy.textContent ?? '').split('\n').map(clean).filter(Boolean);
}

/**
 * The address and the opening-hours lines of one SKM notice board: the title
 * is the first line, the address the second, and the hours follow. SKM labels
 * them freely ("Provozní doba:", "Výdejní doba obědů:", "Opening hours:") and
 * ends English lines with a comma or full stop, so a label is dropped and the
 * trailing punctuation is trimmed; the wording is otherwise SKM's own.
 *
 * A second label after the hours ("Objednávkový systém:") starts another
 * paragraph (links to the ordering system), which is not hours: reading stops
 * there.
 */
export function boardHours(board: Element): { address: string; hours: string[] } {
  const [, address = '', ...rest] = boardLines(board);
  const hours: string[] = [];
  for (const line of rest) {
    if (/:$/.test(line)) {
      if (hours.length > 0) break;
      continue;
    }
    hours.push(line.replace(/[,.]$/, ''));
  }
  return { address, hours };
}

/**
 * The opening hours of the outlet in `container` (`#vydejna-x`, `#menza-jak`,
 * `#vydejna-ka`), from its first notice board; none when the board is gone, so
 * a page that changed shape shows no hours rather than someone else's.
 */
export function parseOutletHours(container: Element): string[] {
  const board = container.querySelector('.notice-board');
  return board ? boardHours(board).hours : [];
}
