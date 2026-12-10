import { useAppStore } from '../src/store/useAppStore';
import { normalizeZameraniName } from '../src/components/SubjectsPanel/utils';
import { zameraniPlan, zameraniStudyPlan } from './registrationZameraniShape';

/**
 * Seeds the zaměření semester (dev/registrationZameraniShape.ts):
 * - `zamerani`: Výběr with Vývoj webových aplikací chosen and its two subjects
 *   waiting, one zaměření still missing (P1a);
 * - `zamerani-group`: the same, with Povinně volitelné open (P1b);
 * - `zamerani-search`: the same, with Navíc open on a search (P1c).
 */
export async function seedZamerani(mode: string): Promise<void> {
  const s = useAppStore.getState();
  // The study plan to replace comes with the boot: wait for it.
  for (let i = 0; i < 100 && !useAppStore.getState().studyPlanDual; i++) {
    await new Promise((r) => setTimeout(r, 100));
  }
  const dual = useAppStore.getState().studyPlanDual;
  if (dual) {
    useAppStore.setState({
      studyPlanDual: { cz: zameraniStudyPlan(dual.cz), en: zameraniStudyPlan(dual.en) },
    });
  }
  const web = zameraniPlan.groups[1]!.subjects.slice(0, 2);
  useAppStore.setState({
    zameraniPicks: [normalizeZameraniName('Zaměření: Vývoj webových aplikací')],
  });
  // And one subject of no group (Navíc), as in the mockup.
  const aos = {
    subjectId: '959999',
    addValue: '959999',
    code: 'EBC-AOS',
    name: 'Architektura operačních systémů',
    faculty: 'PEF',
    credits: 6,
  };
  s.patchRegistration({
    picks: [...web, aos].map((x) => ({ ...x, openAt: null })),
    picksLoaded: true,
  });
  s.openRegistration();
  await new Promise((r) => setTimeout(r, 800));
  if (mode === 'zamerani-group') s.openRegistrationAdd(1);
  if (mode === 'zamerani-search') {
    const io = useAppStore.getState().registrationIo;
    const hit = (code: string, name: string, faculty: string, credits: number) => ({
      subjectId: code,
      addValue: code,
      code,
      name,
      faculty,
      credits,
    });
    useAppStore.setState({
      registrationIo: {
        ...io,
        search: async (ctx, text) => ({
          ...(await io.search(ctx, text)),
          results: [
            hit('ZF-KA1', 'Krajinářská architektura I', 'ZF', 4),
            aos,
            hit('ZF-KAR', 'Krajinářská architektura (RSZ)', 'ZF', 3),
            zameraniPlan.groups[1]!.subjects[0]!,
          ],
        }),
      },
    });
    s.openRegistrationAdd();
    await s.searchRegistrationSubjects('architektura');
  }
}
