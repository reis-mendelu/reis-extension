import { useAppStore } from '../../../store/useAppStore';
import { SubjectDrawerSheet } from './SubjectDrawerSheet';
import { StudyPlanSheet } from './StudyPlanSheet';
import { NotificationsSheet } from './NotificationsSheet';
import { PersonSheet } from './PersonSheet';
import { PersonPhotoSheet } from './PersonPhotoSheet';
import { EduroamSheet } from './EduroamSheet';
import { DocsSheet } from './DocsSheet';
import { SettingsSheet } from './SettingsSheet';
import { SearchSheet } from './SearchSheet';
import { BulletinSheet } from './BulletinSheet';
import { InternshipsSheet } from './InternshipsSheet';
import { MenuSheet } from './MenuSheet';
import { IskamSheet } from './IskamSheet';
import { VenueSheet } from './VenueSheet';
import { ImpersonationSheet } from './ImpersonationSheet';
import { PersonasSheet } from './PersonasSheet';
import { HideLessonSheet } from './HideLessonSheet';
import { LibraryBookSheet } from './LibraryBookSheet';
import { LibraryCancelSheet } from './LibraryCancelSheet';
import { LibraryBookingSheet } from './LibraryBookingSheet';
import { SupportSheet } from './SupportSheet';
import { DayEventsSheet } from './DayEventsSheet';
import { useEscapeClosesSheet } from './useEscapeClosesSheet';
import { RegistrationSheet } from '../registration/RegistrationSheet';
import { RegistrationAddSheet } from '../registration/RegistrationAddSheet';
import { SportSheet } from '../registration/sport/SportSheet';
import { SportDetailSheet } from '../registration/sport/SportDetailSheet';

/**
 * Renders the phone UI's sheet stack, in order, each in its own `Sheet`.
 * Mounted once in `MobileApp`, after `<BottomNav />` — every future sheet
 * kind registers here via the `switch` below rather than mounting itself.
 *
 * Unknown/unimplemented `kind`s render nothing rather than throwing: the
 * `MobileSheet` union still lists `confirm`, which self-mounts inside
 * `ExamsScreen` instead of going through this host.
 */
export function SheetHost() {
  const sheets = useAppStore((s) => s.mobileSheets);
  const popSheet = useAppStore((s) => s.popSheet);
  useEscapeClosesSheet();

  return (
    <>
      {sheets.map((sheet, index) => {
        switch (sheet.kind) {
          case 'subjectDrawer':
            return <SubjectDrawerSheet key={index} sheet={sheet} onClose={popSheet} />;
          case 'studyPlan':
            return <StudyPlanSheet key={index} onClose={popSheet} />;
          case 'registration':
            return <RegistrationSheet key={index} onClose={popSheet} />;
          case 'registrationAdd':
            return <RegistrationAddSheet key={index} group={sheet.group} onClose={popSheet} />;
          case 'registrationSport':
            return <SportSheet key={index} onClose={popSheet} />;
          case 'registrationSportDetail':
            return <SportDetailSheet key={index} code={sheet.code} onClose={popSheet} />;
          case 'notifications':
            return <NotificationsSheet key={index} onClose={popSheet} />;
          case 'person':
            return <PersonSheet key={index} sheet={sheet} onClose={popSheet} />;
          case 'personPhoto':
            return <PersonPhotoSheet key={index} sheet={sheet} onClose={popSheet} />;
          case 'eduroam':
            return <EduroamSheet key={index} onClose={popSheet} />;
          case 'docs':
            return <DocsSheet key={index} onClose={popSheet} />;
          case 'settings':
            return <SettingsSheet key={index} onClose={popSheet} />;
          case 'bulletin':
            return <BulletinSheet key={index} onClose={popSheet} />;
          case 'internships':
            return <InternshipsSheet key={index} onClose={popSheet} />;
          case 'venue':
            return <VenueSheet key={index} sheet={sheet} onClose={popSheet} />;
          case 'menu':
            return (
              <MenuSheet key={index} dayIso={sheet.dayIso} week={sheet.week} onClose={popSheet} />
            );
          case 'isic':
            return <IskamSheet key={index} onClose={popSheet} />;
          case 'search':
            return <SearchSheet key={index} sheet={sheet} onClose={popSheet} />;
          case 'impersonation':
            return <ImpersonationSheet key={index} onClose={popSheet} />;
          case 'personas':
            return <PersonasSheet key={index} onClose={popSheet} />;
          case 'hideLesson':
            return <HideLessonSheet key={index} lesson={sheet.lesson} onClose={popSheet} />;
          case 'libraryBook':
            return <LibraryBookSheet key={index} sheet={sheet} onClose={popSheet} />;
          case 'libraryBooking':
            return <LibraryBookingSheet key={index} eventId={sheet.eventId} onClose={popSheet} />;
          case 'libraryCancel':
            return <LibraryCancelSheet key={index} eventId={sheet.eventId} onClose={popSheet} />;
          case 'support':
            return <SupportSheet key={index} onClose={popSheet} />;
          case 'dayEvents':
            return <DayEventsSheet key={index} sheet={sheet} onClose={popSheet} />;
          default:
            return null;
        }
      })}
    </>
  );
}
