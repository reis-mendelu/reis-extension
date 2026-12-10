/**
 * IS's "Zobrazit důvod" page: why the student cannot sign up for one term.
 *
 * Real markup (IS Mendelu, read 2026-12-10, 35 terms):
 *   <table><tbody>
 *     <tr><td><b>Důvod: </b></td><td>Tento termín je již obsazený.</td></tr>
 *     <tr><td></td><td>…a second reason…</td></tr>
 *   </tbody></table>
 *
 * The table has no id or class and sits after a navigation table, so it is
 * found by its "Důvod:" label, never by position. Every row of it is one
 * reason, in its second cell.
 *
 * Returns null when there is no such table (an expired session answers with
 * the login page): that is "could not read", not "no reason".
 */
export function parseBlockReasonPage(doc: Document): string[] | null {
  const labels = doc.querySelectorAll('td b');
  for (let i = 0; i < labels.length; i++) {
    const label = labels[i];
    const text = (label?.textContent ?? '').replace(/\u00a0/g, ' ').trim();
    if (text !== 'Důvod:' && text !== 'Reason:') continue;

    const table = label?.closest('table');
    if (!table) continue;
    const reasons: string[] = [];
    table.querySelectorAll('tr').forEach((row) => {
      const cell = row.querySelectorAll('td')[1];
      const reason = (cell?.textContent ?? '').replace(/\s+/g, ' ').trim();
      if (reason) reasons.push(reason);
    });
    return reasons.length > 0 ? reasons : null;
  }
  return null;
}
