import type { PageItem } from './types';
import { schoolOrigin } from '../../utils/school';

export const mojeStudiumItemsPart2: PageItem[] = [
  {
    id: 'harmonogram-vyuky',
    label: 'Harmonogram výuky (přehled týdnů)',
    labelEn: 'Academic calendar (weeks overview)',
    href: `${schoolOrigin()}/auth/ca/prehled_tydnu.pl?studium={{studium}};lang={{lang}}`,
  },
  {
    id: 'harmonogram-ak-roku',
    label: 'Harmonogram akademického roku',
    labelEn: 'Academic year schedule',
    // No `fakulta=`: reIS never knows the faculty id, and IS errors on an
    // unfilled one. Logged in, IS opens the student's own faculty by itself.
    href: `${schoolOrigin()}/auth/student/harmonogram.pl?lang={{lang}}`,
  },
  {
    id: 'kontaktni-oddeleni',
    label: 'Kontaktní oddělení',
    labelEn: 'Contact departments',
    // No `fakulta=` (see above): the public "Kam se obrátit" faculty picker.
    href: `${schoolOrigin()}/pracoviste/stud_odd.pl?lang={{lang}}`,
  },
  {
    id: 'statni-zkousky',
    label: 'Prohlídka státních zkoušek',
    labelEn: 'View the State Exams',
    href: `${schoolOrigin()}/auth/student/vysledky_sz.pl?studium={{studium}};lang={{lang}}`,
  },
  {
    id: 'kontaktni-centrum',
    label: 'Kontaktní centrum',
    labelEn: 'Contact centre',
    href: `${schoolOrigin()}/auth/kc/kc.pl?studium={{studium}};lang={{lang}}`,
  },
  {
    id: 'moje-omluvenky',
    label: 'Moje omluvenky',
    labelEn: 'My excuse notes',
    href: `${schoolOrigin()}/auth/student/moje_omluvenky.pl?studium={{studium}};lang={{lang}}`,
  },
  {
    id: 'tisk-dokumentu',
    label: 'Tisk dokumentů',
    labelEn: 'Print documents',
    href: `${schoolOrigin()}/auth/student/tisk_dokumentu.pl?studium={{studium}};lang={{lang}}`,
  },
  {
    id: 'uloziste-dokumentu-student',
    label: 'Úložiště dokumentů',
    labelEn: 'Document storage',
    href: `${schoolOrigin()}/auth/uloziste/index.pl?rezim=7;studium={{studium}};lang={{lang}}`,
  },
  {
    id: 'evaluace-predmetu',
    label: 'Evaluace předmětů studenty',
    labelEn: 'Course evaluation by students',
    href: `${schoolOrigin()}/auth/student/vyplneni_ankety.pl?studium={{studium}};lang={{lang}}`,
  },
  {
    id: 'pracovni-prilezitosti',
    label: 'Portál pracovních příležitostí',
    labelEn: 'Jobs portal',
    href: `${schoolOrigin()}/auth/praxe/index.pl?studium={{studium}};je_student=1;lang={{lang}}`,
  },
  {
    id: 'financovani-studia',
    label: 'Financování studia',
    labelEn: 'Study financing',
    href: `${schoolOrigin()}/auth/student/financovani.pl?studium={{studium}};lang={{lang}}`,
  },
  {
    id: 'ubytovaci-stipendium',
    label: 'Žádost o ubytovací stipendium',
    labelEn: 'Accommodation benefit application form',
    href: `${schoolOrigin()}/auth/student/zadost_ubyt_stip.pl?studium={{studium}};lang={{lang}}`,
  },
  {
    id: 'vyplacena-stipendia',
    label: 'Vyplacená stipendia',
    labelEn: 'Paid-out scholarships',
    href: `${schoolOrigin()}/auth/student/vypl_stip_student.pl?studium={{studium}};lang={{lang}}`,
  },
  {
    id: 'bankovni-spojeni',
    label: 'Bankovní spojení',
    labelEn: 'Bank accounts',
    href: `${schoolOrigin()}/auth/student/bank_spojeni_clovek.pl?lang={{lang}}`,
  },
  {
    id: 'objednavky',
    label: 'Objednávky',
    labelEn: 'Orders',
    href: `${schoolOrigin()}/auth/financovani/objednavky.pl?studium={{studium}};lang={{lang}}`,
  },
  {
    id: 'prihlasky-vymenny-pobyt',
    label: 'Podání přihlášky na výměnný pobyt',
    labelEn: 'Submit exchange programme application',
    href: `${schoolOrigin()}/auth/int/podani_prihlasky.pl?studium={{studium}};lang={{lang}}`,
  },
  {
    id: 'hodnoceni-uspesnosti',
    label: 'Hodnocení úspěšnosti předmětů',
    labelEn: 'Course Attainment Evaluation',
    href: `${schoolOrigin()}/auth/student/hodnoceni.pl?_m=3167;lang={{lang}}`,
  },
  {
    id: 'prihlaska-ke-studiu',
    label: 'Přihláška ke studiu',
    labelEn: 'Study application form',
    href: `${schoolOrigin()}/auth/prihlaska/auth/evidence_eprihlasek.pl?_m=182;lang={{lang}}`,
  },
];
