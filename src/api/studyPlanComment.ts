/**
 * Rules IS states only in the plan's comment ("Komentář ke studijnímu plánu"),
 * which the student's own plan page carries in a collapsed block (decision 20:
 * shown as IS's own text, marked "IS:", never checked by reIS). N-DESG says
 * "Povinností studenta je výběr minimálně jednoho předmětu v AJ…" there and
 * nowhere else.
 *
 * Read from the same page as the plan, studijni_povinnosti.pl: a hider block
 * labelled "Komentář ke studijnímu plánu …" (`nazev_skryti_N`) whose body is
 * `skryt_div_N`, seen on a real student page of 2 Dec 2026. A plan may carry
 * more than one such block, the first empty (N-DESG's catalogue page). The
 * text inside is the faculty's free text; only the paragraphs under a
 * "Povinně volitelné…" heading (an h1–h6, or a paragraph that is only bold)
 * are kept. Anything else is left out.
 */
export interface PlanComment {
  /** The paragraphs under the comment's "Povinně volitelné…" heading, verbatim. */
  elective: string[];
}

const text = (el: Element) => (el.textContent ?? '').replace(/\s+/g, ' ').trim();

/** A heading: an h1–h6, or a paragraph that is only bold text. */
function headingText(el: Element): string | null {
  if (/^H[1-6]$/.test(el.tagName)) return text(el);
  if (el.tagName !== 'P') return null;
  const bold = el.querySelector('strong, b');
  return bold && text(bold) === text(el) && text(el) ? text(el) : null;
}

export function parsePlanComment(doc: Document): PlanComment | null {
  const labels = [...doc.querySelectorAll('[id^="nazev_skryti_"]')].filter((el) =>
    text(el).includes('Komentář ke studijnímu plánu')
  );
  if (labels.length === 0) return null;
  const elective: string[] = [];
  for (const label of labels) {
    const id = label.id.slice('nazev_skryti_'.length);
    const body = doc.getElementById(`skryt_div_${id}`)?.querySelector('td');
    let inElective = false;
    for (const el of body?.children ?? []) {
      const heading = headingText(el);
      if (heading !== null) {
        inElective = /^povinně volitel/i.test(heading);
        continue;
      }
      // Paragraphs only: a rule given as a list is left out (not seen yet).
      const line = el.tagName === 'P' ? text(el) : '';
      if (inElective && line && !elective.includes(line)) elective.push(line);
    }
  }
  return { elective };
}
