import type { PlanGroup, PlanGroups, RegSubject } from '../src/api/registration/types';
import type { StudyPlan, SubjectStatus } from '../src/types/studyPlan';

/**
 * Synthetic plans for the requirement shapes of mockup rows 5–7, so the dev
 * webapp can show each one (`?registration=credits|stacked|specializace|rule`).
 * Made-up subjects; only the shapes are IS's.
 */
let n = 900000;
const subj = (code: string, name: string, credits: number, faculty = 'PEF'): RegSubject => {
  n += 1;
  return { subjectId: String(n), addValue: `${n}:5`, code, name, faculty, credits };
};
const group = (over: Partial<PlanGroup> & Pick<PlanGroup, 'title'>): PlanGroup => ({
  kind: 'elective',
  wholePlan: false,
  subPlan: false,
  subjects: [],
  placeholderRows: 0,
  ...over,
});
const required = (semester: number) =>
  group({
    title: 'Skupina předmětů povinných',
    kind: 'required',
    subjects: [
      subj('EBC-FJP', 'Formální jazyky a překladače', 5),
      subj('EBC-ST', 'Sportovní lezení', 0),
    ].slice(0, semester > 0 ? 2 : 0),
  });

const exchange = ['EXA-UP03', 'EXA-UP04', 'EXA-UP05'].map((c) =>
  subj(c, 'Uznaný předmět ze zahraničního výjezdu', 0)
);

/** 5b: a credit minimum with its bar, and the EXA-UP placeholders. */
const credits: PlanGroups = {
  semester: 4,
  subPlans: [],
  groups: [
    required(4),
    group({
      title: 'Skupina předmětů povinně volitelných (min. 10 kr.)',
      minCredits: 10,
      subjects: [
        // IS's Jaz. and Místo výuky, on made-up rows: an English-taught one and
        // a Lednice one, so the row's chips can be seen (SubjectFacts).
        { ...subj('EBC-FIA', 'Finanční analýza', 4), language: 'eng' },
        subj('EBC-PEN', 'Podnikové finance', 6),
        subj('EBC-DAN', 'Daňová soustava', 5),
        { ...subj('ZAC-ZEL', 'Zelinářství', 5, 'ZF'), place: 'Lednice' },
        ...exchange,
      ],
    }),
  ],
};

/** 5d / 7c: whole-plan groups stacked in the last semester, one met. */
const stacked: PlanGroups = {
  semester: 4,
  subPlans: [],
  groups: [
    required(4),
    group({
      title: 'Skupina předmětů povinně volitelných (min. 29 kr.) za celé studium',
      minCredits: 29,
      wholePlan: true,
      subjects: [subj('EBC-MAR', 'Marketing', 5), subj('EBC-MNG', 'Management', 4)],
    }),
    group({
      title: 'Skupina předmětů povinně volitelných (min. 2 př.) za celé studium',
      minCount: 2,
      wholePlan: true,
      subjects: [subj('EBC-EKM', 'Ekonometrie 1', 6), subj('EBC-FT', 'Finanční trhy', 5)],
    }),
  ],
};

/** 7a: a specializace sub-plan, from IS, with no Změnit. */
const specializace: PlanGroups = {
  semester: 2,
  subPlans: ['ZNDASU Specializace Datová analýza a strojové učení'],
  groups: [
    required(2),
    group({
      title: 'Skupina předmětů povinně volitelných (min. 1 př.)',
      minCount: 1,
      subPlan: true,
      subjects: [subj('ENC-SU', 'Strojové učení', 6), subj('ENC-DA', 'Datová analýza', 6)],
    }),
  ],
};

/** 7d: the plan comment's rule (the "IS:" box) over an elective group. */
const rule: PlanGroups = {
  semester: 2,
  subPlans: [],
  groups: [
    required(2),
    group({
      title: 'Skupina předmětů povinně volitelných (min. 2 př.)',
      minCount: 2,
      subjects: [
        subj('LDC-UXD', 'User Experience Design', 5),
        subj('LDC-TYP', 'Typografie', 5),
        subj('LDC-NDE', 'Nábytkový design', 5),
      ],
    }),
  ],
};

export const SHAPES: Record<string, PlanGroups> = { credits, stacked, specializace, rule };

const done = (code: string, name: string, credits: number): SubjectStatus => ({
  id: '',
  code,
  name,
  credits,
  type: '',
  isEnrolled: false,
  isFulfilled: true,
  enrollmentCount: 1,
  rawStatusText: 'SPLNĚNO',
});

/** The Studijní plán a shape needs: four semesters, what is done, and the comment. */
export function shapeStudyPlan(mode: string, base: StudyPlan): StudyPlan {
  const semesters = Array.from({ length: 4 }, (_, i) => ({
    title: `${i + 1}. semestr`,
    groups: [],
  }));
  const pool =
    mode === 'stacked'
      ? [
          {
            name: 'PV 1',
            statusDescription: '',
            subjects: [
              done('EBC-UCE', 'Účetnictví', 6),
              done('EBC-PRA', 'Právo', 5),
              done('EBC-STA', 'Statistika', 6),
              done('EBC-MIK', 'Mikroekonomie', 6),
              done('EBC-MAK', 'Makroekonomie', 6),
              { ...done('EBC-MNG', 'Management', 4), isFulfilled: false },
            ],
          },
          { name: 'PV 2', statusDescription: '', minCount: 2, subjects: [] },
        ]
      : [];
  return {
    ...base,
    // The snapshot's zaměření would put the chooser over every shape.
    zameranis: [],
    zameraniMinimum: undefined,
    blocks: [
      ...semesters,
      { title: 'Skupiny předmětů pro celý plán', isWholePlanPool: true, groups: pool },
    ],
    ...(mode === 'rule'
      ? {
          comment: {
            elective: [
              'Povinností studenta je výběr minimálně jednoho předmětu v AJ z této skupiny povinně volitelných předmětů.',
            ],
          },
        }
      : {}),
  };
}
