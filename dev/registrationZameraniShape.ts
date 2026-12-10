import type { PlanGroups, RegSubject } from '../src/api/registration/types';
import type { StudyPlan, SubjectStatus } from '../src/types/studyPlan';

/**
 * `?registration=zamerani`: the mockup's 4th semester (P1a, P1b) with four
 * zaměření, one of them Zahraniční mobilita, a subject passed earlier and one
 * whole-plan group the subject taken now fills. Made-up ids; the subjects are
 * catalogue names, no people.
 */
let n = 950000;
const subj = (code: string, name: string, credits: number): RegSubject => {
  n += 1;
  return { subjectId: String(n), addValue: `${n}:5`, code, name, faculty: 'PEF', credits };
};

const offered = [
  subj('EBC-WAF', 'Architektura webových aplikací', 5),
  subj('EBC-WGD', 'Webová grafika a design', 5),
  subj('EBC-VA1', 'Vývoj aplikací pro Android 1', 5),
  subj('EBC-VI1', 'Vývoj aplikací pro iOS 1', 5),
  subj('EBC-EKON', 'Ekonomie', 6),
  subj('EBC-PIS', 'Právo informačních systémů', 5),
  subj('EBC-AR', 'Automatizace a řízení', 5),
  subj('EBC-VIL', 'Virtuální instrumentace v LabVIEW', 5),
];
const exchange = ['EXA-UP03', 'EXA-UP04'].map((c) =>
  subj(c, 'Uznaný předmět ze zahraničního výjezdu', 0)
);

export const zameraniPlan: PlanGroups = {
  semester: 4,
  subPlans: ['ZBOI Zaměření pro bakalářský obor Otevřená informatika'],
  groups: [
    {
      title: 'Skupina předmětů povinných',
      kind: 'required',
      wholePlan: false,
      subPlan: false,
      placeholderRows: 0,
      subjects: [
        subj('EBC-FJP', 'Formální jazyky a překladače', 5),
        subj('EBC-ST', 'Statistika', 6),
      ],
    },
    {
      title: 'Skupina předmětů povinně volitelných (min. 2 př.)',
      kind: 'elective',
      minCount: 2,
      wholePlan: false,
      subPlan: true,
      placeholderRows: 0,
      subjects: [...offered, ...exchange],
    },
    {
      title: 'Skupina předmětů povinně volitelných (min. 1 př.) za celé studium',
      kind: 'elective',
      minCount: 1,
      wholePlan: true,
      subPlan: false,
      placeholderRows: 0,
      subjects: [subj('EBC-MNG', 'Management', 4), subj('EBC-MAR', 'Marketing', 5)],
    },
  ],
};

const status = (code: string, name: string, over: Partial<SubjectStatus> = {}): SubjectStatus => ({
  id: '',
  code,
  name,
  credits: 5,
  type: '',
  isEnrolled: false,
  isFulfilled: false,
  enrollmentCount: 0,
  rawStatusText: '',
  ...over,
});
const ref = (code: string, name: string) => ({ code, name });

/** The study plan: six semesters, Ekonomie passed, Management taken now. */
export function zameraniStudyPlan(base: StudyPlan): StudyPlan {
  const sem = (i: number, subjects: SubjectStatus[] = []) => ({
    title: `${i}. semestr`,
    groups: subjects.length ? [{ name: 'PV', statusDescription: '', subjects }] : [],
  });
  return {
    ...base,
    zameraniMinimum: 2,
    zameranis: [
      {
        name: 'Zaměření: Vývoj webových aplikací',
        subjects: [
          ref('EBC-WAF', 'Architektura webových aplikací'),
          ref('EBC-WGD', 'Webová grafika a design'),
          ref('EBC-WAB', 'Webové aplikace: backend'),
          ref('EBC-ENT', 'Enterprise aplikace'),
        ],
      },
      {
        name: 'Zaměření: Vývoj mobilních aplikací',
        subjects: [
          ref('EBC-VA1', 'Vývoj aplikací pro Android 1'),
          ref('EBC-VI1', 'Vývoj aplikací pro iOS 1'),
          ref('EBC-VA2', 'Android 2'),
          ref('EBC-VI2', 'iOS 2'),
        ],
      },
      {
        name: 'Zaměření: Řízení podniku',
        subjects: [
          ref('EBC-EKON', 'Ekonomie'),
          ref('EBC-PIS', 'Právo informačních systémů'),
          ref('EBC-MAR1', 'Marketing 1'),
          ref('EBC-KIS', 'Koncepce a inovace v IS/ICT'),
        ],
      },
      {
        name: 'Zaměření: Vývoj vestavěných systémů',
        subjects: [
          ref('EBC-AR', 'Automatizace a řízení'),
          ref('EBC-VIL', 'Virtuální instrumentace v LabVIEW'),
          ref('EBC-MPP', 'Měření parametrů prostředí'),
          ref('EBC-RTP', 'Řízení technologických procesů'),
        ],
      },
      {
        name: 'Zaměření: Zahraniční mobilita',
        subjects: exchange.map((s) => ref(s.code, s.name)),
      },
    ],
    blocks: [
      sem(1),
      sem(2, [status('EBC-EKON', 'Ekonomie', { isFulfilled: true, rawStatusText: 'SPLNĚNO' })]),
      sem(3),
      {
        // IS's own lines for the semester (studijni_povinnosti.pl): what reIS shows as missing.
        title: '4. semestr',
        groups: [
          {
            name: 'Skupina předmětů povinných',
            statusDescription: 'NESPLNĚNA chybí 2 předměty',
            subjects: [
              status('EBC-FJP', 'Formální jazyky a překladače'),
              status('EBC-ST', 'Statistika'),
            ],
          },
          {
            name: 'Skupina předmětů povinně volitelných (min. 2 př.)',
            statusDescription: 'NESPLNĚNA chybí 2 předměty',
            subjects: offered
              .filter((s) => s.code !== 'EBC-EKON')
              .map((s) => status(s.code, s.name)),
          },
        ],
      },
      sem(5, [
        status('EBC-WAB', 'Webové aplikace: backend'),
        status('EBC-VA2', 'Android 2'),
        status('EBC-VI2', 'iOS 2'),
        status('EBC-MAR1', 'Marketing 1'),
        status('EBC-MPP', 'Měření parametrů prostředí'),
      ]),
      sem(6, [
        status('EBC-ENT', 'Enterprise aplikace'),
        status('EBC-KIS', 'Koncepce a inovace v IS/ICT'),
        status('EBC-RTP', 'Řízení technologických procesů'),
      ]),
      {
        title: 'Skupiny předmětů pro celý plán',
        isWholePlanPool: true,
        groups: [
          {
            name: 'PV 1',
            statusDescription: 'NESPLNĚNA chybí 1 předmět',
            minCount: 1,
            subjects: [status('EBC-MNG', 'Management', { isEnrolled: true })],
          },
        ],
      },
    ],
  };
}
