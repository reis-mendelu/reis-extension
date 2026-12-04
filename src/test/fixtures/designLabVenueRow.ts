import type { VenueRow } from '../../api/venues';

/**
 * Design Lab MENDELU's `venues` row, as seeded by
 * supabase/migrations/20261204120100_venue_designlab.sql. Hours (the espresso
 * bar's), rental and exhibition prices and Instagram are from
 * ldf.mendelu.cz/design-lab-mendelu/, checked 2026-12-04; the espresso bar's
 * menu and the pin's position are placeholders (see the migration). Tests read
 * it; the app reads the table.
 */
export const DESIGNLAB_VENUE_ROW: VenueRow = {
  id: 'designlab',
  association_id: 'designlab',
  title: 'Design Lab MENDELU',
  kind: {
    cz: 'Espresso bar a galerie',
    en: 'Espresso bar & gallery',
  },
  place: {
    cz: 'Budova F10',
    en: 'Building F10',
  },
  address: {
    cz: 'Kampus Černá Pole · mezi budovami C a T',
    en: 'Černá Pole campus · between buildings C and T',
  },
  room_code: null,
  coord_lng: 16.61668,
  coord_lat: 49.21189,
  hours: [
    {
      day: 1,
      open: '07:30',
      close: '18:00',
    },
    {
      day: 2,
      open: '07:30',
      close: '18:00',
    },
    {
      day: 3,
      open: '07:30',
      close: '18:00',
    },
    {
      day: 4,
      open: '07:30',
      close: '18:00',
    },
    {
      day: 5,
      open: '07:30',
      close: '15:00',
    },
  ],
  closed_from: null,
  closed_until: null,
  lunch: null,
  lunch_week: null,
  menu: [
    {
      id: 'espresso',
      title: {
        cz: 'Espresso bar',
        en: 'Espresso bar',
      },
      photo: null,
      items: [
        {
          name: 'Espresso',
          price: '–',
        },
        {
          name: 'Cappuccino',
          price: '–',
        },
        {
          name: 'Caffè Latte',
          price: '–',
        },
        {
          name: 'Čaj',
          price: '–',
        },
      ],
    },
    {
      id: 'rental',
      title: {
        cz: 'Pronájem a výstavy',
        en: 'Rental & exhibitions',
      },
      photo: null,
      items: [
        {
          name: 'Prostory v 2. NP, den 8–16 h (bez DPH)',
          price: 5000,
        },
        {
          name: 'Každá další hodina (bez DPH)',
          price: 1000,
        },
        {
          name: 'Výstava MENDELU, 2 týdny (bez DPH)',
          price: 10000,
        },
        {
          name: 'Výstava externí, 2 týdny (bez DPH)',
          price: 20000,
        },
      ],
    },
  ],
  photos: [],
  url: 'https://ldf.mendelu.cz/design-lab-mendelu/',
  instagram: 'design_lab_mendelu',
  prices_checked: '2026-12-04',
  sort_order: 10,
};
