import { useRef, useState } from 'react';
import {
  Wifi,
  FileText,
  FileUp,
  MessageSquarePlus,
  LogOut,
  ShieldCheck,
  Settings,
} from 'lucide-react';
import { useAppStore } from '../../../store/useAppStore';
import { useTranslation } from '../../../hooks/useTranslation';
import { SignOutConfirm } from '../sheets/SignOutConfirm';
import { AboutSection } from './profile/AboutSection';
import { StudySwitcher } from '../../StudySwitcher/StudySwitcher';
import { ProfileIdentity } from './profile/ProfileIdentity';
import { IskamProfileRow } from './profile/IskamProfileRow';
import { HelpRow } from './profile/HelpRow';
import { CommunityRows } from './profile/CommunityRows';
import { NavRow } from '../primitives/NavRow';
import { ScreenHeader } from './calendar/ScreenHeader';
import { AlwaysScrollable } from '../primitives/AlwaysScrollable';
import { ScrollMoreFade } from '../primitives/ScrollMoreFade';
import { currentSchool } from '../../../utils/school';

/**
 * The profile TAB: a way into Nastavení, eduroam setup, documents, feedback and
 * logout. Reuses the shared report form (mounted by `MobileApp`) rather than
 * rebuilding it. No societies section: there is nothing to choose (spec
 * 2026-10-08); the console is reached by holding the name.
 *
 * No hidden-items list here: since a held lesson can be hidden on the phone
 * too (#43, 2026-11-06), the list is in Nastavení (`HiddenLessonsRows`), where
 * the first-hide hint says it is.
 */
export function ProfileScreen() {
  const { t } = useTranslation();
  const pushSheet = useAppStore((s) => s.pushSheet);
  const openReport = useAppStore((s) => s.openReport);
  const openSchoolPages = useAppStore((s) => s.openSchoolPages);
  const [signOutOpen, setSignOutOpen] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Signed in to the console on this device (held the name once): keep a way back.
  const hasAdminSession = useAppStore((s) => s.adminSession !== null);
  const openSocietyAdmin = useAppStore((s) => s.openSocietyAdmin);

  return (
    <div data-testid="profile-screen" className="relative flex flex-1 flex-col overflow-hidden">
      {/* No eyebrow: the header's title block shares its row with the three
          action buttons, so at 320px it has ~152px — a programme name needs
          206px and was truncated there. The identity gets its own full-width
          block below instead, which is where it lived as a sheet. */}
      <ScreenHeader title={t('sidebar.profile')} />
      <ProfileIdentity />

      {/* Profil scrolls. The rows are budgeted to fit a typical student on a
          375×667 SE (15–23px to spare, measured 2026-11-27), but that is a
          preference, not a guarantee: a 320×568 SE, two studies, a society
          admin's Správa row or the partner block on a 375×812 mini all push the
          last rows under the nav. ScrollMoreFade below says so while they are.

          pb-[84px], not pb-24. The floating BottomNav needs 76px of clearance —
          measured, `innerHeight - nav.top` at 375×780 — and 96 reserved 20px of
          nothing below the last row. 8px of margin over the measurement, so a
          taller nav does not silently tuck under. */}
      <div ref={scrollRef} data-testid="profile-scroll" className="flex-1 overflow-y-auto">
        <AlwaysScrollable className="pb-[calc(84px_+_var(--safe-bottom,0px))]">
          {/* One row, not a group: calendar view, language and dark mode are set
            once (spec 2026-10-09), so they sit one tap down and the screen
            keeps its room for things a student comes here to do. The second
            line names what is inside, like every row here — the bare values
            ("Den · Čeština · Tmavý") read as noise out of context. */}
          {/* First, above Nastavení: for the few students with two studies it
              decides what every other tab shows. Renders nothing otherwise. */}
          <StudySwitcher className="px-4 pb-1 pt-2" />
          <div className="pt-2">
            <NavRow
              icon={Settings}
              label={t('mobile.profile.settings')}
              sublabel={t('mobile.profile.settingsSub')}
              onClick={() => pushSheet({ kind: 'settings' })}
            />
          </div>

          <div className="px-4 pb-0.5 pt-2 text-xs font-bold uppercase tracking-wider text-base-content/60">
            {t('mobile.profile.atSchool')}
          </div>
          {/* First in the group: a balance is checked far more often than a
            one-time device setup, and in Jídelníček alone few students found
            it (Task List, 2026-11-07). Phone and iPad app only. */}
          <IskamProfileRow />
          {/* eduroam lives here rather than on the Student hub: it is a one-time
            device setup, which is what a settings screen is for, and it was
            competing for attention with everyday shortcuts. One tap, same
            sheet — SheetHost stacks it above this one. */}
          <NavRow
            icon={Wifi}
            label={t('mobile.student.eduroam')}
            sublabel={t('mobile.student.eduroamSub')}
            onClick={() => pushSheet({ kind: 'eduroam' })}
          />
          {/* Dokumenty was the last card on the Student hub. The hub's IS page
            directory is gone from the phone tree (every link opened the system
            browser, which has no IS session), so the card follows eduroam here
            rather than keeping a whole segment alive for one button. */}
          <NavRow
            icon={FileText}
            label={t('mobile.student.documents')}
            sublabel={t('mobile.student.documentsSub')}
            onClick={() => pushSheet({ kind: 'docs' })}
          />

          {/* Your programme's Discord (2026-11-29, moved from Předměty: only
            informatics students use it). One row for those students, nothing
            for the rest, so the budget above holds for everyone else. */}
          <CommunityRows />

          {hasAdminSession && (
            <NavRow icon={ShieldCheck} label={t('admin.entry')} onClick={openSocietyAdmin} />
          )}

          <div className="mx-4 my-2 h-px bg-base-content/10" />

          <HelpRow />
          <NavRow
            icon={MessageSquarePlus}
            label={t('settings.reportBug')}
            onClick={() => openReport()}
          />
          {/* A school reIS only derives from the shared UIS logic (spec §1): the
              phone apps are MENDELU's today, so this shows nowhere yet. */}
          {currentSchool.tier === 'derived' && currentSchool.has('reports') && (
            <NavRow
              icon={FileUp}
              label={t('sendPage.school.row')}
              onClick={() => void openSchoolPages()}
            />
          )}

          <button
            type="button"
            onClick={() => setSignOutOpen(true)}
            className="flex w-full items-center gap-3 px-4 py-3 text-[var(--tone-error)]"
          >
            <LogOut size={17} className="flex-shrink-0" />
            <span className="flex-1 text-left text-md font-medium">{t('settings.logout')}</span>
          </button>

          {/* Open, not behind a row: a credit that has to be opened is a credit
            nobody reads, and a student writing a bug report should find the
            version without hunting for it. */}
          <AboutSection />
        </AlwaysScrollable>
      </div>
      <ScrollMoreFade scrollerRef={scrollRef} />

      <SignOutConfirm open={signOutOpen} onCancel={() => setSignOutOpen(false)} />
    </div>
  );
}
