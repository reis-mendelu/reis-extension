import { FileText, Loader2 } from 'lucide-react';
import { FileList } from './FileList';
import { FileListSkeleton } from './FileListSkeleton';
import { SyllabusTab } from './SyllabusTab';
import { ClassmatesTab } from './ClassmatesTab';
import { ZaznamnikTab } from './ZaznamnikTab';
import { SuccessRateTab } from '../SuccessRateTab';
import { SelectionBox, DragHint } from './DragHint';
import { ISBacklink } from './ISBacklink';
import type { FileGroup, DrawerTab, PdfRowMeta } from './types';
import type { SyllabusRequirements, ParsedFile } from '../../types/documents';
import { useTranslation } from '../../hooks/useTranslation';
import { useAppStore } from '../../store/useAppStore';
import { LoadFailed } from '../LoadFailed';
import { SendPageButton } from '../SendPage/SendPageButton';
import { PersonaUnavailable } from '../Impersonation/PersonaUnavailable';
import type { BlockLesson } from '../../types/calendarTypes';
import type { SelectedSubject } from '../../types/app';
import type { Classmate } from '../../types/classmates';
import type { DownloadTick } from '../../hooks/ui/readBlobWithProgress';
import type { FileRowHint } from '../../utils/contentDisposition';

interface DrawerTabBodyProps {
  tab: DrawerTab;
  lesson: BlockLesson | SelectedSubject | null;
  files: ParsedFile[] | null;
  isFilesLoading: boolean;
  isSyncing: boolean;
  isDragging: boolean;

  selectionBoxStyle: { left: number; top: number; width: number; height: number } | null;
  showDragHint: boolean;
  groupedFiles: FileGroup[];
  selectedIds: string[];
  fileRefs: React.MutableRefObject<Map<string, HTMLDivElement>>;
  ignoreClickRef: React.MutableRefObject<boolean>;
  toggleSelect: (id: string, e: React.SyntheticEvent) => void;
  openFile: (link: string, row?: FileRowHint) => void;
  onViewPdf?: (link: string, meta: PdfRowMeta) => void;
  openingLink?: string | null;
  downloadingLinks?: Record<string, DownloadTick>;
  onDownloadSingle?: (link: string, row?: FileRowHint) => void;
  resolvedCourseId: string;
  syllabusResult: { syllabus: SyllabusRequirements | null; isLoading: boolean };
  folderUrl?: string;
  lastVisitedAt?: number | null;
  /** Forwarded to FileList — off for the phone drawer. */
  selectable?: boolean;
  /**
   * Whether the tab bodies render their own trailing 'IS MENDELU' link.
   * Off for the phone sheet. It was switched off while that sheet pinned an
   * 'Otevřít v IS MENDELU' footer, so every tab showed two identical links;
   * #341 then dropped the footer (it opened the file structure whatever tab
   * you were on), so the phone's tabs now have no IS link at all — except the
   * záznamník, which has no opt-out: its pair of IS links shows on both trees.
   */
  showIsBacklink?: boolean;
  /** Forwarded to ClassmatesTab — the phone routes taps to its own PersonSheet. */
  onSelectPerson?: (classmate: Classmate) => void;
  /** Forwarded to ClassmatesTab — off for the phone's narrow rows. */
  showStudyInfo?: boolean;
}

/**
 * Renders the body for whichever drawer tab is active — no surrounding
 * chrome (header, tab bar). Shared by the desktop file drawer and the
 * mobile bottom sheet.
 */
export function DrawerTabBody({
  tab,
  lesson,
  files,
  isFilesLoading,
  isSyncing,
  isDragging,
  selectionBoxStyle,
  showDragHint,
  groupedFiles,
  selectedIds,
  fileRefs,
  ignoreClickRef,
  toggleSelect,
  openFile,
  onViewPdf,
  openingLink,
  downloadingLinks,
  onDownloadSingle,
  resolvedCourseId,
  syllabusResult,
  folderUrl,
  lastVisitedAt,
  selectable,
  showIsBacklink = true,
  onSelectPerson,
  showStudyInfo,
}: DrawerTabBodyProps) {
  const { t, language } = useTranslation();
  const courseCode = lesson?.courseCode ?? '';
  const filesFailed = useAppStore((s) => !!courseCode && !!s.filesError[courseCode]);
  const refreshFilesForSubject = useAppStore((s) => s.refreshFilesForSubject);
  const impersonating = useAppStore((s) => s.impersonation != null);

  if (tab === 'files') {
    const isEmpty = !files || files.length === 0;
    // Files are the subject's: a subject shared with the admin keeps its list.
    if (impersonating && isEmpty) return <PersonaUnavailable what="files" className="m-4" />;
    const showSkeleton = isFilesLoading && isEmpty;
    // Cached files beat the failure; with none, the failure beats a background
    // sync's "loading" bar, which would otherwise hide it (Návrhy #26).
    const showFailed = filesFailed && isEmpty && !isFilesLoading;
    const showProgress = showSkeleton || (isSyncing && isEmpty && !showFailed);

    return (
      <>
        <SelectionBox isDragging={isDragging} style={selectionBoxStyle} />
        <DragHint show={showDragHint} />
        {showProgress && (
          <div className="flex items-center gap-2 text-xs text-base-content/70 font-medium px-6 py-4 bg-base-200/30 border-b border-base-300 animate-in fade-in slide-in-from-top-1">
            <Loader2 size={12} className="text-primary animate-spin" />
            <span>{t('course.sync.loadingFiles') || 'Loading files...'}</span>
          </div>
        )}

        {showSkeleton ? (
          <FileListSkeleton />
        ) : showFailed ? (
          <div className="flex flex-1 flex-col items-center">
            <LoadFailed testId="files-error" onRetry={() => refreshFilesForSubject(courseCode)} />
            {/* The folder page itself, for when reIS cannot read it (UIS spec
                §4): a parse that finds nothing is an empty folder, so the
                failure is where a student can hand us the page. */}
            {folderUrl && (
              <SendPageButton
                page="files"
                folderUrl={folderUrl}
                className="btn btn-ghost btn-sm mb-6 gap-2 text-base-content"
              />
            )}
          </div>
        ) : isEmpty && !showProgress ? (
          <div className="flex flex-1 flex-col items-center justify-center h-full p-6 text-center">
            <FileText className="w-12 h-12 text-base-content/20 mb-3" />
            {/* One message regardless of how the subject was reached. The
                search case used to claim files exist only for subjects in the
                schedule, which is simply not true — a searched subject can have
                files, and saying otherwise sent students to IS for nothing. */}
            <p className="text-sm text-base-content/60">{t('course.footer.noFilesAvailable')}</p>
            {folderUrl && showIsBacklink && (
              <ISBacklink
                href={
                  folderUrl.includes('?')
                    ? `${folderUrl};lang=${language === 'cz' ? 'cz' : 'en'}`
                    : `${folderUrl}?lang=${language === 'cz' ? 'cz' : 'en'}`
                }
                showBorder={false}
              />
            )}
          </div>
        ) : (
          <FileList
            key={lesson?.courseCode || ''}
            groups={groupedFiles}
            selectedIds={selectedIds}
            courseCode={lesson?.courseCode || ''}
            fileRefs={fileRefs}
            ignoreClickRef={ignoreClickRef}
            onToggleSelect={toggleSelect}
            onOpenFile={openFile}
            onViewPdf={onViewPdf}
            openingLink={openingLink}
            downloadingLinks={downloadingLinks}
            onDownloadSingle={onDownloadSingle}
            folderUrl={folderUrl}
            lastVisitedAt={lastVisitedAt}
            selectable={selectable}
            showIsBacklink={showIsBacklink}
          />
        )}
      </>
    );
  }

  if (tab === 'syllabus')
    return (
      <SyllabusTab
        showIsBacklink={showIsBacklink}
        courseCode={lesson?.courseCode || ''}
        courseId={resolvedCourseId}
        courseName={lesson?.courseName ?? ''}
        prefetchedResult={syllabusResult}
      />
    );
  if (tab === 'classmates')
    return (
      <ClassmatesTab
        courseCode={lesson?.courseCode || ''}
        showIsBacklink={showIsBacklink}
        onSelectPerson={onSelectPerson}
        showStudyInfo={showStudyInfo}
      />
    );
  if (tab === 'zaznamnik') return <ZaznamnikTab courseCode={lesson?.courseCode || ''} />;

  return (
    <SuccessRateTab
      showIsBacklink={showIsBacklink}
      courseCode={lesson?.courseCode || ''}
      facultyCode={(lesson as { facultyCode?: string } | null)?.facultyCode}
    />
  );
}
