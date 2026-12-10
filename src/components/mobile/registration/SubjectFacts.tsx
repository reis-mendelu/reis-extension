import { Languages, MapPin } from 'lucide-react';
import { useTranslation } from '../../../hooks/useTranslation';
import type { RegSubject } from '../../../api/registration/types';

/** The values every row on the real page carries (9 Dec 2026): a row with these needs no chip. */
const USUAL_PLACE = 'Brno';
const USUAL_LANGUAGE = 'cz';

const chip = 'badge badge-ghost flex-shrink-0 gap-1 text-xs font-semibold text-base-content';

/**
 * Where and in which language IS says a subject is taught, when that is not
 * the usual Brno in Czech: a Lednice-only or an English-taught subject. The
 * place is IS's own text. The language is IS's code, worded for "eng" (the one
 * non-Czech code seen on the page) and shown as IS writes any other.
 */
export function SubjectFacts({ subject }: { subject: RegSubject }) {
  const { t } = useTranslation();
  const place = subject.place && subject.place !== USUAL_PLACE ? subject.place : null;
  const lang =
    subject.language && subject.language !== USUAL_LANGUAGE
      ? subject.language === 'eng'
        ? t('registration.taughtInEnglish')
        : subject.language
      : null;
  if (!place && !lang) return null;
  return (
    <div className="mt-1 flex flex-wrap gap-1.5">
      {place && (
        <span data-testid="registration-place" className={chip}>
          <MapPin size={12} aria-hidden />
          {place}
        </span>
      )}
      {lang && (
        <span data-testid="registration-language" className={chip}>
          <Languages size={12} aria-hidden />
          {lang}
        </span>
      )}
    </div>
  );
}
