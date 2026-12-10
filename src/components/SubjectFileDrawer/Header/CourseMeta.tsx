import { User, Map as MapIcon, Clock, ChevronDown, ChevronUp } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from '../../../hooks/useTranslation';
import { useAppStore } from '../../../store/useAppStore';
import { trackFeatureSignal } from '../../../api/featureUsage';
import type { BlockLesson } from '../../../types/calendarTypes';
import type { CourseMetadata } from '../../../types/documents';
import { PersonHoverCard } from '../../PersonHoverCard';
import { MapHoverCard } from '../../MapHoverCard';
import roomsIndexJson from '../../../data/map/rooms-index.json';
import type { RoomIndexEntry } from '../../../types/campusMap';
import { lookupRoomTarget } from '../../../utils/rooms/lookupRoomPlace';
import { currentSchool, schoolOrigin } from '../../../utils/school';

const INDEX = roomsIndexJson as RoomIndexEntry[];
export function CourseMeta({
  lesson,
  courseInfo,
  isSearchContext,
}: {
  lesson: BlockLesson | null;
  courseInfo: CourseMetadata | undefined;
  isSearchContext: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const { t, language } = useTranslation();
  // MENDELU's room index: another school's room must never open MENDELU's map.
  const target = useMemo(
    () => (currentSchool.has('campusMap') ? lookupRoomTarget(lesson?.room, INDEX) : null),
    [lesson?.room]
  );

  if (!isSearchContext) {
    return (
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-4 text-sm text-base-content/75 flex-wrap">
          {/* ... teachers, rooms, etc. */}
          {lesson?.teachers && lesson.teachers.length > 0 && (
            <span className="inline-flex items-center gap-1.5">
              {lesson.teachers[0].id ? (
                <PersonHoverCard
                  personId={String(lesson.teachers[0].id)}
                  className="flex items-center gap-1"
                >
                  <a
                    href={`${schoolOrigin()}/auth/lide/clovek.pl?;id=${lesson.teachers[0].id};lang=${language === 'cz' ? 'cz' : 'en'}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="clickable-link flex items-center gap-1"
                  >
                    <User size={14} />
                    <span>{lesson.teachers[0].fullName}</span>
                  </a>
                </PersonHoverCard>
              ) : (
                <span className="flex items-center gap-1">
                  <User size={14} />
                  <span>{lesson.teachers.map((t) => t.fullName).join(', ')}</span>
                </span>
              )}
            </span>
          )}
          {lesson?.room && target && (
            // The room code is the control, and every room the map can find
            // gets the same one. This used to branch on `startsWith('Q')` —
            // building Q is PEF — which gave a PEF student a hover card and
            // everyone else a bare button over a lookup that then failed.
            // A room with no floor plan still gets the button (the map shows
            // its building), but not the floor-plan hover card it has no plan for.
            <RoomButtonFrame room={lesson.room} withPlan={target.kind === 'room'}>
              <button
                onClick={() => {
                  // The extension's lesson-to-map path (spec 2026-12-10).
                  void trackFeatureSignal('map_from_lesson');
                  useAppStore.getState().focusRoomByCode(lesson.room, { from: 'lesson' });
                }}
                className="flex items-center gap-1 hover:text-success transition-colors"
              >
                <MapIcon size={14} />
                <span>{lesson.room}</span>
              </button>
            </RoomButtonFrame>
          )}
          {lesson?.room && !target && (
            // Nothing in the dataset carries this room or its building — a
            // lesson held online, or a site with no pin yet. Still say where
            // the lesson is; just don't offer to show a place we cannot point at.
            <span className="flex items-center gap-1">
              <MapIcon size={14} />
              <span>{lesson.room}</span>
            </span>
          )}
          {lesson?.startTime && (
            <span className="flex items-center gap-1">
              <Clock size={14} />
              <span>
                {lesson.startTime} - {lesson.endTime}
              </span>
            </span>
          )}
        </div>
      </div>
    );
  }
  const displayed = expanded ? courseInfo?.teachers : courseInfo?.teachers?.slice(0, 3);
  return (
    <div className="flex flex-col gap-2 w-full mt-1 text-sm text-base-content/75">
      {courseInfo?.garant && (
        <div className="flex items-center gap-2">
          <User size={14} className="text-base-content/70" />
          <span className="text-[13px] text-base-content/70 italic font-bold">
            {t('course.garant')}{' '}
            <span className="font-bold text-base-content/70 not-italic">
              {courseInfo.garant.id ? (
                <PersonHoverCard personId={String(courseInfo.garant.id)}>
                  <a
                    href={`${schoolOrigin()}/auth/lide/clovek.pl?id=${courseInfo.garant.id};lang=${language}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:underline"
                  >
                    {courseInfo.garant.name}
                  </a>
                </PersonHoverCard>
              ) : (
                courseInfo.garant.name
              )}
            </span>
          </span>
        </div>
      )}
      {(courseInfo?.teachers?.length ?? 0) > 0 && (
        <div className="flex items-start gap-2">
          <span className="text-[13px] text-base-content/70 italic font-bold mt-0.5">
            {t('course.teachers')}
          </span>
          <div className="flex flex-col gap-1.5 flex-1">
            {displayed?.map((teacher, i) => (
              <div key={i} className="flex items-center gap-2 leading-none">
                <span className="text-[13px] font-bold text-base-content/70">
                  {teacher.id ? (
                    <PersonHoverCard personId={String(teacher.id)}>
                      <a
                        href={`${schoolOrigin()}/auth/lide/clovek.pl?id=${teacher.id};lang=${language}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:underline"
                      >
                        {teacher.name}
                      </a>
                    </PersonHoverCard>
                  ) : (
                    teacher.name
                  )}
                </span>
                {teacher.roles && (
                  <span className="hidden sm:inline text-[11px] text-base-content/70">
                    ({teacher.roles.toLowerCase()})
                  </span>
                )}
              </div>
            ))}
            {(courseInfo?.teachers?.length ?? 0) > 3 && (
              <button
                onClick={() => setExpanded(!expanded)}
                className="flex items-center gap-1 text-[11px] font-bold text-primary"
              >
                {expanded ? (
                  <>
                    <span>{t('course.showLess')}</span>
                    <ChevronUp size={12} />
                  </>
                ) : (
                  <>
                    <span>
                      {t('course.showMore')} ({(courseInfo?.teachers?.length ?? 0) - 3})
                    </span>
                    <ChevronDown size={12} />
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/** The floor-plan hover card around the room control, only when there is a plan. */
function RoomButtonFrame({
  room,
  withPlan,
  children,
}: {
  room: string;
  withPlan: boolean;
  children: ReactNode;
}) {
  return withPlan ? (
    <MapHoverCard roomName={room} className="flex items-center">
      {children}
    </MapHoverCard>
  ) : (
    <span className="flex items-center">{children}</span>
  );
}
