import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parsePlanGroups } from '../../../api/registration/parsePlan';
import type { ArchRow } from '../../../api/registration/types';
import type { StudyPlan, SubjectStatus } from '../../../types/studyPlan';

/**
 * A B-OI student registering semester 4 (LS 2026/2027) as IS showed it on
 * 10 Dec 2026, after the PEF opening: registrace.pl's plan view (the real
 * fixture of 8 Dec, whose groups did not change), the arch as IS listed it
 * that day, and the Studijní plán's groups with IS's own status lines.
 * No person in it: the row ids are made up.
 */
export const registracePlan = parsePlanGroups(
  readFileSync(resolve(__dirname, '../../../api/registration/__fixtures__/plan.html'), 'utf8')
);

const arch = (code: string, name: string, credits: number, required = false): ArchRow => ({
  code,
  name,
  subjectId: code,
  faculty: code === 'LEZ' ? 'CSA' : 'PEF',
  required,
  credits,
  insertedAt: '09.12.2026 02:45:01',
  limit: null,
  rank: null,
  // On 10 Dec IS offered a remove box on every row, the povinné ones too.
  rowId: `r-${code}`,
  met: true,
  reasons: [],
  exemption: null,
});

export const liveArch: ArchRow[] = [
  arch('EBC-AOS', 'Architektura operačních systémů', 6, true),
  arch('EBC-WAF', 'Architektura webových aplikací', 5),
  arch('EBC-FJP', 'Formální jazyky a překladače', 5, true),
  arch('LEZ', 'Sportovní lezení', 0),
  arch('EBC-ST', 'Statistika', 6, true),
  arch('EBC-WGD', 'Webová grafika a design', 5),
];

const subject = (
  code: string,
  credits: number,
  state: 'passed' | 'enrolled' | 'none' = 'none',
  id = ''
): SubjectStatus => ({
  id,
  code,
  name: code,
  credits,
  type: 'zk',
  isEnrolled: state === 'enrolled',
  isFulfilled: state === 'passed',
  enrollmentCount: state === 'none' ? 0 : 1,
  rawStatusText: state === 'passed' ? 'SPLNĚNO' : state === 'enrolled' ? 'ZAPSÁNO' : 'NEZAPSÁNO',
});

/** IS's Studijní plán (studijni_povinnosti.pl), the groups as IS printed them on 10 Dec. */
export function liveStudyPlan(zboiStatus = 'NESPLNĚNA chybí 2 předměty'): StudyPlan {
  return {
    title: 'B-OI prez - ZS 2025/2026',
    isFulfilled: false,
    creditsAcquired: 59,
    creditsRequired: 180,
    blocks: [
      {
        title: '3. semestr ZS 2026/2027 - PEF',
        groups: [
          {
            name: 'Skupina předmětů povinně volitelných (min. 1 př.)',
            statusDescription: 'NESPLNĚNA chybí 1 předmět',
            minCount: 1,
            subjects: [subject('EBC-PCP', 6), subject('EBC-PJ', 6, 'enrolled', '164077')],
          },
        ],
      },
      {
        title: '4. semestr LS 2026/2027 - PEF',
        groups: [
          {
            name: 'Skupina předmětů povinných',
            statusDescription: 'NESPLNĚNA chybí 2 předměty',
            subjects: [subject('EBC-FJP', 5), subject('EBC-ST', 6)],
          },
          {
            name: 'Skupina předmětů povinně volitelných (min. 2 př.)',
            statusDescription: 'NESPLNĚNA chybí 2 předměty',
            minCount: 2,
            subjects: ['EBC-ZBRP', 'EBC-ZBVMA', 'EBC-ZBVVS', 'EBC-ZBVWA', 'EBA-ZBZM'].map((c) =>
              subject(c, 0)
            ),
          },
          {
            name: 'Skupina předmětů povinně volitelných (min. 4 př.)',
            statusDescription: zboiStatus,
            minCount: 4,
            subjects: [
              subject('EBC-WAF', 5),
              subject('EBC-AR', 5),
              subject('EBC-EKON', 6),
              subject('EBC-PIS', 5),
              subject('EXA-UP01', 3, 'passed', '167279'),
              subject('EXA-UP02', 4, zboiStatus.includes('chybí 3') ? 'none' : 'passed', '167286'),
              subject('EBC-VIL', 5),
              subject('EBC-VA1', 5),
              subject('EBC-VI1', 5),
              subject('EBC-WGD', 5),
            ],
          },
        ],
      },
      {
        title: '5. semestr (dosud neaktivní)',
        groups: [
          {
            name: 'Skupina předmětů povinných',
            statusDescription: 'NESPLNĚNA chybí 5 předmětů',
            subjects: [subject('EBC-AIS', 5), subject('EBC-BSII', 2)],
          },
        ],
      },
      {
        title: 'Skupiny předmětů pro celý plán',
        isWholePlanPool: true,
        groups: [
          {
            name: 'Skupina předmětů povinně volitelných (min. 1 př.)',
            statusDescription: 'NESPLNĚNA chybí 1 předmět',
            minCount: 1,
            subjects: [
              subject('EBC-EKM', 6),
              subject('EBC-FT', 5),
              subject('EBC-MNG', 4, 'enrolled'),
            ],
          },
        ],
      },
      {
        title: 'Volitelné předměty za celé období daného studia',
        isWholePlanPool: true,
        groups: [
          {
            name: 'Skupina předmětů volitelných (min. 0 kr.)',
            statusDescription: 'SPLNĚNA',
            minCredits: 0,
            subjects: [
              subject('BĚH', 0, 'passed', '163071'),
              subject('KRED2', 1, 'passed', '163088'),
              subject('KRED', 1, 'passed', '160338'),
              subject('PLA', 0, 'passed', '160335'),
            ],
          },
        ],
      },
    ],
    zameranis: [
      {
        name: 'Zaměření: vývoj webových aplikací',
        subjects: [
          { code: 'EBC-WAF', name: 'Architektura webových aplikací' },
          { code: 'EBC-WGD', name: 'Webová grafika a design' },
        ],
      },
      {
        name: 'Zaměření: vývoj mobilních aplikací',
        subjects: [
          { code: 'EBC-VA1', name: 'Vývoj aplikací pro Android 1' },
          { code: 'EBC-VI1', name: 'Vývoj aplikací pro iOS 1' },
        ],
      },
      {
        name: 'Zaměření: zahraniční mobilita',
        subjects: [
          { code: 'EXA-UP01', name: 'Uznaný předmět ze zahraničního výjezdu 1' },
          { code: 'EXA-UP02', name: 'Uznaný předmět ze zahraničního výjezdu 2' },
        ],
      },
    ],
    zameraniMinimum: 2,
  };
}
