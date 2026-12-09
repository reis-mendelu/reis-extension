import { useState, useEffect, useCallback, useMemo } from 'react';
import { localTodayIso } from '../components/CampusMap/eventWindow';
import { useViewer } from './useViewer';
import { useAppStore } from '../store/useAppStore';
import { STUDY_AIDS_REFRESH_GAP_MS } from '../store/slices/createStudyAidsSlice';
import { pragueMinuteIso } from '../utils/isNoticeRows';
import { buildFeed } from '../utils/novinky/buildFeed';

export function useNotificationFeed() {
  const [isOpen, setIsOpen] = useState(false);

  const allNotifications = useAppStore((s) => s.notifications.data);
  const loading = useAppStore((s) => s.notifications.status === 'loading');
  const readIds = useAppStore((s) => s.notifications.readIds);
  const viewedIds = useAppStore((s) => s.notifications.viewedIds);

  const markNotificationsRead = useAppStore((s) => s.markNotificationsRead);
  const markNotificationViewed = useAppStore((s) => s.markNotificationViewed);
  const fetchNotifications = useAppStore((s) => s.fetchNotifications);
  const refreshQuestions = useAppStore((s) => s.refreshQuestions);

  const societies = useAppStore((s) => s.societies);
  const language = useAppStore((s) => s.language);
  const isNotices = useAppStore((s) => s.isNotices);
  const isNoticeMutes = useAppStore((s) => s.isNoticeMutes);
  const loadIsNoticesIfStale = useAppStore((s) => s.loadIsNoticesIfStale);
  const loadStudyAidsIfStale = useAppStore((s) => s.loadStudyAidsIfStale);
  const viewer = useViewer();
  const societyPrefs = useAppStore((s) => s.societyPrefs);

  // A string, so it is stable across renders within a day and the memo below
  // does not rebuild the list (and re-render every consumer) on every tick.
  // The LOCAL day, never toISOString() (UTC): at 00:30 in Brno UTC still says
  // yesterday, exactly when "is this event over?" changes its answer.
  // Selected from the store's clock, which the pulse advances: read with a
  // bare `localTodayIso()` at render, nothing re-rendered this hook at
  // midnight, so a feed left open overnight kept yesterday's list.
  const todayIso = useAppStore((s) => localTodayIso(s.now));
  // To the minute in Prague time, for IS notices' own display window (utils/isNoticeRows).
  const nowMinute = useAppStore((s) => pragueMinuteIso(s.now));

  // Three questions: is the student in this event's audience (utils/eventAudience
  // — no follow list), has the event already happened, and is it within the
  // Novinky week? The list can come from `notifications_cache` in IndexedDB,
  // which is written whenever a fetch lands and is never re-examined, so
  // without the second question a past event stays in the feed unread and
  // highlighted — "deskovky notification still shows and highlights even a day
  // after they happened". The week also holds back anything the console lists
  // as "Naplánované" further out (the old 14-day gate, now inside it). Both
  // trees read this list, so the badge, the rows and the view counter follow it.
  const notifications = useMemo(
    () =>
      buildFeed({
        allNotifications,
        societies,
        viewer,
        societyPrefs,
        todayIso,
        nowMinute,
        isNotices,
        isNoticeMutes,
        language,
      }),
    [
      allNotifications,
      societies,
      viewer,
      societyPrefs,
      todayIso,
      nowMinute,
      isNotices,
      isNoticeMutes,
      language,
    ]
  );

  // Novinky's questions refresh with the feed they sit in, and so does who the
  // study-aids link is shown to: both are public content a phone left running for
  // days would otherwise never see change.
  const load = useCallback(async () => {
    await Promise.all([
      fetchNotifications(),
      refreshQuestions(),
      loadIsNoticesIfStale(),
      loadStudyAidsIfStale(STUDY_AIDS_REFRESH_GAP_MS),
    ]);
  }, [fetchNotifications, refreshQuestions, loadIsNoticesIfStale, loadStudyAidsIfStale]);

  useEffect(() => {
    const id = setInterval(load, 300000);
    return () => clearInterval(id);
  }, [load]);

  const toggle = () => {
    setIsOpen(!isOpen);
    // A question published a moment ago shows on the next open, not at the
    // next five-minute refresh (review #587). The phone's bell does the same.
    if (!isOpen) void refreshQuestions();
    if (!isOpen && notifications.length > 0) {
      markNotificationsRead(notifications.map((n) => n.id));
    }
  };

  const markVisible = (id: string) => {
    markNotificationViewed(id);
  };

  return {
    isOpen,
    setIsOpen,
    notifications,
    loading,
    readIds,
    viewedIds,
    toggle,
    markVisible,
    load,
  };
}
