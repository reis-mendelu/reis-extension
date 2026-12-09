import { fetchWithAuth } from '../client';
import { schoolOrigin } from '../../utils/school';
import { logError } from '../../utils/reportError';
import { isErrorMessage, parseExemptionForm, type ExemptionForm } from './exemption';

// The žádost o výjimku send, in its own file like examSwap.ts: reIS for Claude
// must never reach it (mcpStaysReadOnly.test.ts fails on any POST in its graph).
// A real žádost e-mails a real teacher, so nothing here is tested live.

const FORM_PATH = /^\/auth\/student\/zadani_zadosti\.pl\?/;

export type ExemptionAnswer =
  /**
   * IS answered with a page that is not the form. No send was ever captured, so
   * reIS cannot tell IS's success page from an error page: only a read of
   * registrace.pl made after the POST says whether the žádost is in.
   */
  | { kind: 'unconfirmed' }
  /** IS handed the form back, with its red message if it gave one. */
  | { kind: 'notConfirmed'; message: string }
  | { kind: 'emptyReason' }
  | { kind: 'failed' };

/**
 * GET the form behind the link IS put in the arch row. The send posts only the
 * hidden fields read here (decision 2), so it is never built blind.
 */
export async function openExemptionForm(href: string): Promise<ExemptionForm | null> {
  if (!FORM_PATH.test(href)) return null;
  try {
    const res = await fetchWithAuth(`${schoolOrigin()}${href}`, { method: 'GET' });
    return parseExemptionForm(await res.text());
  } catch (error) {
    logError('Api.openExemptionForm', error);
    return null;
  }
}

/** POST the žádost: the form's own hidden fields, the student's reason, IS's submit. */
export async function sendExemption(form: ExemptionForm, reason: string): Promise<ExemptionAnswer> {
  const text = reason.trim();
  if (!text) return { kind: 'emptyReason' };
  const body = new URLSearchParams([...form.hidden, [form.reasonField, text], form.submit]);
  try {
    const res = await fetchWithAuth(`${schoolOrigin()}${form.action}`, {
      method: 'POST',
      body: body.toString(),
    });
    const html = await res.text();
    if (parseExemptionForm(html)) return { kind: 'notConfirmed', message: isErrorMessage(html) };
    return { kind: 'unconfirmed' };
  } catch (error) {
    logError('Api.sendExemption', error);
    return { kind: 'failed' };
  }
}
