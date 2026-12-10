import type { PlanGroup, PlanGroups, RegSubject } from './types';
import { cellText, parseHtml, syllabusId, toInt } from './domText';

// Parser for registrace.pl's answer to `_zobraz_plan`: the student's own plan
// for the semester being registered, as one table per plan ("Studijní plán:
// …"), a zaměření sub-plan included. Built from a real page of 8 Dec 2026.
// IS prints no "chybí": the minimum is in the heading ("(min. 2 př.)").

function groupFromHeading(cell: Element, subPlan: boolean): PlanGroup {
  const heading = cell.querySelector('b');
  // The first line of the bold heading; the second is IS's group code.
  const first = cellText(
    heading?.childNodes[0] instanceof Text ? (heading.childNodes[0] as unknown as Element) : null
  );
  const title = first || cellText(heading).split('(')[0]!.trim();
  const lower = title.toLowerCase();
  const kind: PlanGroup['kind'] = lower.includes('povinně volitel')
    ? 'elective'
    : lower.includes('povinn')
      ? 'required'
      : 'optional';
  const count = /min\.\s*(\d+)\s*př/.exec(title)?.[1];
  const credits = /min\.\s*(\d+)\s*kr/.exec(title)?.[1];
  return {
    title,
    kind,
    ...(count ? { minCount: toInt(count) } : {}),
    ...(credits ? { minCredits: toInt(credits) } : {}),
    wholePlan: /za celé studium/i.test(title),
    subPlan,
    subjects: [],
    placeholderRows: 0,
  };
}

function semesterFromCode(cell: Element): number | null {
  const m = /-P?V?(\d+)\)\s*$/.exec(cellText(cell.querySelector('b')));
  return m ? toInt(m[1]!) : null;
}

export function parsePlanGroups(html: string): PlanGroups {
  const doc = parseHtml(html);
  const groups: PlanGroup[] = [];
  let semester: number | null = null;
  const subPlans: string[] = [];
  let planIndex = -1;
  for (const el of doc.querySelectorAll('big, table')) {
    if (el.tagName === 'BIG') {
      const big = cellText(el);
      if (big.startsWith('Studijní plán:')) {
        planIndex += 1;
        // "Studijní plán: ZBOI Zaměření pro …, prezenční": the form is the last part.
        if (planIndex > 0)
          subPlans.push(
            big
              .slice('Studijní plán:'.length)
              .replace(/,[^,]*$/, '')
              .trim()
          );
      }
      continue;
    }
    if (planIndex < 0) continue;
    let current: PlanGroup | null = null;
    let head: string[] = [];
    for (const tr of el.querySelectorAll(':scope > tbody > tr')) {
      const cells = [...tr.querySelectorAll('td')];
      const only = cells.length === 1 ? cells[0] : undefined;
      if (only?.getAttribute('colspan') && only.querySelector('b')) {
        current = groupFromHeading(only, planIndex > 0);
        if (planIndex === 0 && semester === null && !current.wholePlan) {
          semester = semesterFromCode(only);
        }
        groups.push(current);
        continue;
      }
      if (tr.classList.contains('zahlavi')) {
        head = cells.map((c) => cellText(c));
        continue;
      }
      if (!current || head.length === 0) continue;
      const at = (name: string) => cells[head.indexOf(name)];
      const box = tr.querySelector('input[name="_predm_pridat"]');
      if (!box) {
        current.placeholderRows += 1;
        continue;
      }
      const subject: RegSubject = {
        subjectId: syllabusId(at('Předmět')),
        addValue: box.getAttribute('value') ?? '',
        code: cellText(at('Kód')),
        name: cellText(at('Předmět')),
        faculty: cellText(at('Fak.')) || null,
        credits: toInt(cellText(at('Kr.'))),
        language: cellText(at('Jaz.')) || null,
        place: cellText(at('Místo výuky')) || null,
      };
      current.subjects.push(subject);
    }
    planIndex = Math.max(planIndex, 0);
  }
  return { semester, groups, subPlans };
}
