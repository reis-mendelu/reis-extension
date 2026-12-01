import type { DayMenu, MenuPage, OutletMenu } from '../types/menuTypes';
import type { Language } from '../store/types';
import { fetchPublic } from './publicPage';
import { parsePizzeria } from './menuPizzeria';
import { parseOutletHours } from './skmBoard';
import { fetchMenzaHoursOverrides } from './menzaHours';

const LANG_CONFIG: Record<
  Language,
  {
    url: string;
    outlets: Record<string, string>;
    soupCategory: string;
    mainCategory: string;
  }
> = {
  cz: {
    url: 'https://skm.mendelu.cz/stravovani/28603-jidelni-listek',
    outlets: { 'vydejna-x': 'X', 'vydejna-ka': 'KA', 'menza-jak': 'JAK' },
    soupCategory: 'Polévka',
    mainCategory: 'Hlavní jídlo',
  },
  en: {
    url: 'https://skm.mendelu.cz/en/catering/28604-menu',
    outlets: { 'vydejna-x': 'X', 'vydejna-ka': 'KA', 'canteen-jak': 'JAK' },
    soupCategory: 'Soup',
    mainCategory: 'Main dish',
  },
};

function parseDishName(row: Element): string {
  return (
    row.querySelector('.j-nazev .j-slozeni')?.textContent?.trim() ??
    row.querySelector('.j-nazev span')?.textContent?.trim() ??
    ''
  );
}

function parseOutlet(container: Element, config: (typeof LANG_CONFIG)[Language]): DayMenu[] {
  const days: DayMenu[] = [];
  const targetCategories = new Set([config.soupCategory, config.mainCategory]);
  const h3s = container.querySelectorAll('h3');

  for (const h3 of h3s) {
    const date = h3.textContent?.trim() ?? '';
    const table = h3.nextElementSibling;
    if (!table || !table.classList.contains('jidelnicek')) continue;

    let currentCategory = '';
    const day: DayMenu = { date, soup: null, mainDishes: [] };

    const rows = table.querySelectorAll('tr');
    for (const row of rows) {
      const catCell = row.querySelector('.j-kategorie');
      if (catCell) {
        currentCategory = catCell.textContent?.trim() ?? '';
        continue;
      }

      if (!row.classList.contains('jidlo')) continue;
      if (!targetCategories.has(currentCategory)) continue;

      const name = parseDishName(row);
      if (currentCategory === config.soupCategory) {
        day.soup = name;
      } else {
        day.mainDishes.push(name);
      }
    }

    days.push(day);
  }

  return days;
}

export async function fetchMenu(lang: Language): Promise<MenuPage> {
  const config = LANG_CONFIG[lang];
  // fetchPublic, not fetchViaProxy: on Capacitor there is no content script to
  // answer REIS_FETCH, so the proxy call hung for the full 30s timeout and the
  // jídelníček simply never appeared on the iPad. See api/publicPage.ts.
  // The admin's override rides along: it is one more public read, and it
  // never fails the menu (null when unknown).
  const [html, overrides] = await Promise.all([
    fetchPublic(config.url),
    fetchMenzaHoursOverrides(),
  ]);
  const doc = new DOMParser().parseFromString(html, 'text/html');

  const result: OutletMenu[] = [];

  for (const [id, label] of Object.entries(config.outlets)) {
    const container = doc.getElementById(id);
    if (!container) continue;
    result.push({
      outlet: label,
      hours: parseOutletHours(container),
      days: parseOutlet(container, config),
    });
  }

  // The pizzeria is a tab of the same page, so it costs no second request. A page
  // that no longer has it, or that changed shape, is no pizzeria, not a failure.
  return { outlets: result, pizzeria: parsePizzeria(doc), overrides };
}
