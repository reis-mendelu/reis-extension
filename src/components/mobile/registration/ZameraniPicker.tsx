import type { ZameraniCard } from '../../../services/registration/zameraniCards';
import { ZameraniCardView } from './ZameraniCardView';

/**
 * Povinně volitelné as zaměření (mockup P1b): one card per zaměření, a way to
 * find the group's subjects. No count of zaměření: what the group still needs
 * is IS's own number, in the heading above (Dominik 2026-12-10).
 */
export function ZameraniPicker({ cards }: { cards: ZameraniCard[] }) {
  return (
    <>
      {cards.map((card) => (
        <ZameraniCardView key={card.key} card={card} />
      ))}
    </>
  );
}
