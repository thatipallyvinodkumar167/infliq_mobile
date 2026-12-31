import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { EventItem } from '../data/events';
import { eventsV2Api } from '../services/infliqApi';

const STORAGE_KEY = 'infliq_event_bookings_v1';

export interface BookingNotification {
  id: string;
  eventId: string;
  eventTitle: string;
  eventDate: string;
  headline: string;
  message: string;
  timestamp: string;
  read: boolean;
}

interface EventsBookingContextValue {
  events: EventItem[];
  bookedIds: Record<string, boolean>;
  notifications: BookingNotification[];
  unreadCount: number;
  latestToast: BookingNotification | null;
  bookEvent: (eventId: string) => BookingNotification | null;
  markAsRead: (notificationId: string) => void;
  markAllAsRead: () => void;
  dismissToast: () => void;
}

const EventsBookingContext = createContext<EventsBookingContextValue | null>(null);

export function EventsBookingProvider({ children }: { children: React.ReactNode }) {
  const [liveEvents, setLiveEvents] = useState<EventItem[]>([]);
  const [bookedIds, setBookedIds] = useState<Record<string, boolean>>({});
  const [notifications, setNotifications] = useState<BookingNotification[]>([]);
  const [latestToast, setLatestToast] = useState<BookingNotification | null>(null);

  useEffect(() => {
    eventsV2Api
      .list()
      .then((res: any) => {
        const list = Array.isArray(res?.events) ? res.events : Array.isArray(res) ? res : [];
        if (list.length > 0) setLiveEvents(list);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!raw) return;
        const parsed = JSON.parse(raw) as {
          bookedIds?: Record<string, boolean>;
          notifications?: BookingNotification[];
        };
        if (parsed.bookedIds) setBookedIds(parsed.bookedIds);
        if (Array.isArray(parsed.notifications)) setNotifications(parsed.notifications);
      })
      .catch(() => {});
  }, []);

  const persist = useCallback((nextBooked: Record<string, boolean>, nextNotifs: BookingNotification[]) => {
    AsyncStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ bookedIds: nextBooked, notifications: nextNotifs }),
    ).catch(() => {});
  }, []);

  const events = useMemo(
    () =>
      liveEvents.map((ev) => ({
        ...ev,
        availableTickets: bookedIds[ev.id] ? Math.max(0, (ev.availableTickets ?? 0) - 1) : ev.availableTickets,
      })),
    [liveEvents, bookedIds],
  );

  const bookEvent = useCallback(
    (eventId: string): BookingNotification | null => {
      if (bookedIds[eventId]) return null;
      const match = liveEvents.find((e) => e.id === eventId);
      const title = match?.title;
      const dateLabel = match?.dateLabel;
      if (!title || !dateLabel) return null;
      eventsV2Api.book(eventId).catch(() => {});

      const now = new Date();
      const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const notif: BookingNotification = {
        id: `booking-${eventId}-${now.getTime()}`,
        eventId,
        eventTitle: title,
        eventDate: dateLabel,
        headline: 'Congratulations! Your event booking has been confirmed.',
        message: `${title} – Successfully Booked!`,
        timestamp: `Today at ${timeStr}`,
        read: false,
      };

      const nextBooked = { ...bookedIds, [eventId]: true };
      const nextNotifs = [notif, ...notifications];
      setBookedIds(nextBooked);
      setNotifications(nextNotifs);
      setLatestToast(notif);
      persist(nextBooked, nextNotifs);
      return notif;
    },
    [liveEvents, bookedIds, notifications, persist],
  );

  const markAsRead = useCallback(
    (notificationId: string) => {
      setNotifications((prev) => {
        const next = prev.map((n) => (n.id === notificationId ? { ...n, read: true } : n));
        persist(bookedIds, next);
        return next;
      });
    },
    [bookedIds, persist],
  );

  const markAllAsRead = useCallback(() => {
    setNotifications((prev) => {
      const next = prev.map((n) => ({ ...n, read: true }));
      persist(bookedIds, next);
      return next;
    });
  }, [bookedIds, persist]);

  const dismissToast = useCallback(() => setLatestToast(null), []);

  const unreadCount = useMemo(() => notifications.filter((n) => !n.read).length, [notifications]);

  const value = useMemo(
    () => ({
      events,
      bookedIds,
      notifications,
      unreadCount,
      latestToast,
      bookEvent,
      markAsRead,
      markAllAsRead,
      dismissToast,
    }),
    [events, bookedIds, notifications, unreadCount, latestToast, bookEvent, markAsRead, markAllAsRead, dismissToast],
  );

  return <EventsBookingContext.Provider value={value}>{children}</EventsBookingContext.Provider>;
}

export function useEventsBooking() {
  const ctx = useContext(EventsBookingContext);
  if (!ctx) {
    throw new Error('useEventsBooking must be used within EventsBookingProvider');
  }
  return ctx;
}
