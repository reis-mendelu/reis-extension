import type { MenzaHoursOverrides } from '../utils/menzaHours';

export interface DayMenu {
  date: string;
  soup: string | null;
  mainDishes: string[];
}

export interface OutletMenu {
  outlet: string;
  /**
   * The canteen's opening hours: SKM's own lines, as written, or the ones a
   * reIS admin set in their place (api/menzaHours.ts). Empty when the page
   * gives none; absent on a menu stored before this field existed.
   */
  hours?: string[];
  days: DayMenu[];
}

export interface PizzaItem {
  /** As SKM prints it, allergens dropped: "01. PIZZA POLLO". */
  name: string;
  /** The student price, in Kč. */
  price: number;
}

/**
 * The pizzeria at Zemědělská 1, the "Pizzerie" tab of SKM's jídelní lístek.
 * Unlike the canteens it has no days: it is the standing offer, so it is one
 * menu. `hours` are SKM's own lines, not parsed: the page words them freely
 * and differently per language.
 */
export interface PizzeriaMenu {
  address: string;
  hours: string[];
  pizzas: PizzaItem[];
}

/** Everything the SKM page gives for one language. */
export interface MenuPage {
  outlets: OutletMenu[];
  pizzeria: PizzeriaMenu | null;
  /**
   * The hours a reIS admin set in place of SKM's, or null when that answer is
   * unknown (a failed request): the store then keeps the ones it had.
   */
  overrides?: MenzaHoursOverrides | null;
}
