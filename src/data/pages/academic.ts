import type { PageCategory } from './types';
import { schoolOrigin } from '../../utils/school';

export const vedaVyzkum: PageCategory = {
  id: 'veda-vyzkum',
  label: 'Věda a výzkum',
  labelEn: 'Science and research',
  icon: 'Microscope',
  expandable: true,
  children: [
    {
      id: 'parovani-publikaci',
      label: 'Párování publikací',
      labelEn: 'Matching of publications',
      href: `${schoolOrigin()}/auth/vv/parovani_publikaci.pl?_m=225;lang={{lang}}`,
    },
    {
      id: 'zivotopisne-udaje',
      label: 'Životopisné údaje',
      labelEn: 'Biographical information',
      href: `${schoolOrigin()}/auth/vv/bio/?_m=219;lang={{lang}}`,
    },
    {
      id: 'tvorba-zivotopisu',
      label: 'Tvorba životopisů',
      labelEn: 'Creation of CVs',
      href: `${schoolOrigin()}/auth/vv/bio/zivotopis.pl?_m=721;lang={{lang}}`,
    },
  ],
};

export const elearning: PageCategory = {
  id: 'elearning',
  label: 'E-learning',
  labelEn: 'eLearning',
  icon: 'Monitor',
  expandable: true,
  children: [
    {
      id: 'testy-zkouseni',
      label: 'Testy a zkoušení',
      labelEn: 'Tests and examinations',
      href: `${schoolOrigin()}/auth/elis/ot/psani_testu.pl?_m=205;lang={{lang}}`,
    },
    {
      id: 'eknihovajna',
      label: 'Elektronické studijní materiály',
      labelEn: 'Electronic study materials',
      href: `${schoolOrigin()}/auth/eknihovna/?_m=206;lang={{lang}}`,
    },
  ],
};
