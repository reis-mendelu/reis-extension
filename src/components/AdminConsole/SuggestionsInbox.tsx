import { SCHOOL_PROFILES, isSchoolId } from '../../utils/schoolProfiles';
import { Reply } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { useTranslation } from '../../hooks/useTranslation';
import type { SuggestionRow } from '../../types/suggestions';
import { getPlatform } from '../../platform';
import { buildReplyHref } from '../../utils/suggestionReply';
import { SuggestionAttachments } from './SuggestionAttachments';
import { SuggestionPage } from './SuggestionPage';

const TYPE_BADGE: Record<SuggestionRow['type'], string> = {
  bug: 'badge-error',
  idea: 'badge-warning',
  other: 'badge-ghost',
};

export function SuggestionsInbox() {
  const items = useAppStore((s) => s.suggestions);
  const update = useAppStore((s) => s.updateSuggestionStatus);
  const pending = useAppStore((s) => s.suggestionsPending);
  const { t } = useTranslation();
  const native = getPlatform().kind === 'capacitor';

  if (items.length === 0) {
    return (
      <p className="text-sm text-base-content/60 py-6 text-center">{t('admin.noSuggestions')}</p>
    );
  }

  return (
    // No height cap or scroller of its own: both consoles render this inside a
    // pane that already scrolls, and a nested 384px box left the pane empty.
    <ul className="space-y-2">
      {items.map((s) => {
        const replyHref = buildReplyHref(s, { native });
        return (
          <li
            key={s.id}
            className={`rounded-lg border border-base-300 p-3 ${
              s.status === 'new' ? 'bg-base-200' : 'bg-base-100 opacity-60'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              {/* min-w-0: a flex item defaults to min-width:auto, which pins it to
                its longest unbreakable run — a 120-char title with no spaces then
                pushes the type badge off-screen and makes the row scroll
                sideways. break-words only takes effect once shrinking is allowed. */}
              <span className="min-w-0 font-semibold text-sm break-words">{s.title}</span>
              <span className={`badge badge-sm shrink-0 ${TYPE_BADGE[s.type]}`}>{s.type}</span>
            </div>
            <p className="text-xs text-base-content/70 mt-1 whitespace-pre-wrap break-words">
              {s.body}
            </p>
            <div className="flex flex-wrap gap-x-3 gap-y-1 mt-2 text-[10px] text-base-content/50">
              {/* Every UIS school reports since December 2026: name any but MENDELU. */}
              {s.school && s.school !== 'mendelu' && (
                <span className="font-semibold text-base-content/70">
                  {isSchoolId(s.school) ? SCHOOL_PROFILES[s.school].name : s.school}
                </span>
              )}
              <span>{s.screen}</span>
              <span>
                {s.browser_name} {s.browser_version}
              </span>
              {(s.platform || s.os_version) && (
                <span>{[s.platform, s.os_version].filter(Boolean).join(' · ')}</span>
              )}
              <span>{s.viewport}</span>
              <span>{new Date(s.created_at).toLocaleDateString()}</span>
              {s.contact && <span className="break-all">{s.contact}</span>}
            </div>
            {s.attachments && <SuggestionAttachments id={s.id} summary={s.attachments} />}
            {s.pages?.map((p) => (
              <SuggestionPage key={p.page_name} id={s.id} name={p.page_name} />
            ))}
            <div className="flex gap-2 mt-2">
              {replyHref && (
                // Native: no target, so installExternalLinkHandler leaves the
                // mailto: to the WebView, which hands it to the phone's mail app.
                <a
                  href={replyHref}
                  {...(native ? {} : { target: '_blank', rel: 'noopener noreferrer' })}
                  className="btn btn-xs btn-outline btn-primary gap-1"
                >
                  <Reply size={12} aria-hidden="true" />
                  {t('admin.reply')}
                </a>
              )}
              <button
                className="btn btn-xs btn-ghost"
                onClick={() => void update(s.id, 'triaged')}
                disabled={s.status !== 'new' || pending.includes(s.id)}
              >
                {t('admin.markTriaged')}
              </button>
              <button
                className="btn btn-xs btn-ghost"
                onClick={() => void update(s.id, 'done')}
                disabled={s.status === 'done' || pending.includes(s.id)}
              >
                {t('admin.markDone')}
              </button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
