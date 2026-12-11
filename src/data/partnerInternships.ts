import type { FeatureSignal } from '../api/featureUsage';

/**
 * Partner programmes shown under Stáže (internships), keyed by partner id.
 *
 * Who sees one is the partner's own audience (`societies.audience`, matched on
 * the device by `matchingPartners`), so a programme reaches exactly the
 * students its partner is shown to: EY's reaches PEF.
 *
 * Bundled rather than in the database: one programme does not need a console
 * form yet. When partners manage their own, this moves to a table.
 */
export interface PartnerInternship {
  /** `Society.id` of the partner offering it. */
  partnerId: string;
  /** The programme's own name; not translated. */
  title: string;
  url: string;
  /**
   * What counts a click on the card: the installs that clicked, handed to the
   * partner. One label per programme, so adding a programme means adding its
   * label to `FEATURE_SIGNALS` and the database whitelist first.
   */
  clickSignal: FeatureSignal;
  body: { cz: string; en: string };
}

export const PARTNER_INTERNSHIPS: readonly PartnerInternship[] = [
  {
    partnerId: 'ey',
    title: 'Cesta s EY',
    // Straight to the open positions for students and graduates (Dominik,
    // 2026-12-11): the home page made a student look for them.
    url: 'https://cestasey.cz/volne-pozice?experienceRequired=student,absolvent',
    clickSignal: 'internship_click_ey',
    body: {
      cz: 'Program EY pro studenty. Podrobnosti najdeš na webu programu.',
      en: "EY's programme for students. The details are on the programme's website.",
    },
  },
  {
    // A single open position under the programme (Tonda, 2026-11-29): the
    // generic site first, then this job in Brno. Its own label, because a
    // click on the job is a different number for EY than a click on the site.
    partnerId: 'ey',
    title: 'Audit support specialist – Centrum auditních služeb',
    url: 'https://cestasey.cz/volne-pozice/2001464139-audit-support-specialist---centrum-auditnich-sluzeb',
    clickSignal: 'internship_click_ey_brno',
    body: {
      cz: 'Volná pozice v EY v Brně, plný úvazek. Podrobnosti a přihláška jsou na webu.',
      en: 'An open full-time position at EY in Brno. The details and the application are on the website.',
    },
  },
];
