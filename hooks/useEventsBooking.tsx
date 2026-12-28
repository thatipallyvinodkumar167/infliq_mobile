import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { GLOBAL_PULSE_EVENTS, type EventItem } from '../data/events';
import { GEO_CITIES } from '../data/geoHierarchy';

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
  const [bookedIds, setBookedIds] = useState<Record<string, boolean>>({});
  const [notifications, setNotifications] = useState<BookingNotification[]>([]);
  const [latestToast, setLatestToast] = useState<BookingNotification | null>(null);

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
      GLOBAL_PULSE_EVENTS.map((ev) => ({
        ...ev,
        availableTickets: bookedIds[ev.id] ? Math.max(0, ev.availableTickets - 1) : ev.availableTickets,
      })),
    [bookedIds],
  );

  const bookEvent = useCallback(
    (eventId: string): BookingNotification | null => {
      if (bookedIds[eventId]) return null;
      const globalMatch = GLOBAL_PULSE_EVENTS.find((e) => e.id === eventId);
      const cityMatch = GEO_CITIES.flatMap((c) => c.events).find(
        (e) => e.eventId === eventId || e.id === eventId,
      );
      const title = globalMatch?.title ?? cityMatch?.title;
      const dateLabel = globalMatch?.dateLabel ?? cityMatch?.date;
      if (!title || !dateLabel) return null;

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
    [bookedIds, notifications, persist],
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
