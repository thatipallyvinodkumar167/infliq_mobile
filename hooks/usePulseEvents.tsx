import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fromServer, sampleEvents, toPlaces, type PulseEvent, type PulsePlace } from '../data/pulseEvents';
import { eventsV2Api } from '../services/infliqApi';
import { useAuth } from './useAuth';

/** The server sends no notification for a booking, so the app keeps its own, per account, on this phone. */
export interface BookingNote {
  id: string;
  eventId: string;
  title: string;
  dateLabel: string;
  city: string;
  createdAt: string;
  read: boolean;
}

interface Value {
  events: PulseEvent[];
  places: PulsePlace[];
  bookedIds: Record<string, boolean>;
  notes: BookingNote[];
  unreadNotes: number;
  refresh: () => Promise<void>;
  /** Resolves to null when booked, otherwise to a message for the person. */
  book: (event: PulseEvent) => Promise<string | null>;
  readNote: (id: string) => void;
  readAllNotes: () => void;
  removeNote: (id: string) => void;
}

const Context = createContext<Value | null>(null);
type Saved = { bookedIds: Record<string, boolean>; notes: BookingNote[] };
const EMPTY: Saved = { bookedIds: {}, notes: [] };
const keyFor = (userId: string) => `infliq_bookings_v2:${userId}`;

export function PulseEventsProvider({ children }: { children: React.ReactNode }) {
  const { user, isAuthenticated } = useAuth();
  const userId = isAuthenticated && user?.id ? String(user.id) : null;
  const samples = useMemo(() => sampleEvents(), []);
  const [live, setLive] = useState<PulseEvent[]>([]);
  const [saved, setSaved] = useState<Saved>(EMPTY);
  const savedRef = useRef<Saved>(EMPTY);
  const owner = useRef<string | null>(null);

  const change = useCallback((next: (s: Saved) => Saved) => {
    savedRef.current = next(savedRef.current);
    setSaved(savedRef.current);
    if (owner.current) AsyncStorage.setItem(keyFor(owner.current), JSON.stringify(savedRef.current)).catch(() => {});
  }, []);

  useEffect(() => {
    owner.current = null;
    savedRef.current = EMPTY;
    setSaved(EMPTY);
    if (!userId) return;
    let current = true;
    AsyncStorage.getItem(keyFor(userId))
      .then((raw) => {
        if (!current) return;
        const was = raw ? JSON.parse(raw) : null;
        // Keep anything booked while this was loading.
        const now = savedRef.current;
        savedRef.current = {
          bookedIds: { ...(was?.bookedIds ?? {}), ...now.bookedIds },
          notes: [...now.notes, ...(Array.isArray(was?.notes) ? was.notes : [])],
        };
        setSaved(savedRef.current);
      })
      .catch(() => {})
      .finally(() => {
        if (current) owner.current = userId;
      });
    return () => {
      current = false;
    };
  }, [userId]);

  const refresh = useCallback(async () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    try {
      const res: any = await eventsV2Api.list({ fromDate: today.toISOString(), limit: 100 });
      const rows: any[] = Array.isArray(res?.events) ? res.events : Array.isArray(res) ? res : [];
      setLive(rows.map((r) => fromServer(r, samples)).filter((e): e is PulseEvent => !!e));
      const mine = rows.filter((r) => typeof r?.isBooked === 'boolean');
      if (mine.length && owner.current) {
        change((s) => {
          const bookedIds = { ...s.bookedIds };
          for (const r of mine) {
            if (r.isBooked) bookedIds[String(r.id)] = true;
            else delete bookedIds[String(r.id)];
          }
          return { ...s, bookedIds };
        });
      }
    } catch {
      // The examples still show; the next visit to the globe tries again.
    }
  }, [samples, change]);

  const events = useMemo(() => [...live, ...samples], [live, samples]);
  const places = useMemo(() => toPlaces(events), [events]);

  const book = useCallback(
    async (event: PulseEvent): Promise<string | null> => {
      if (!userId) return 'Log in to book this event.';
      if (savedRef.current.bookedIds[event.id]) return null;
      if (!event.sample) {
        try {
          await eventsV2Api.book(event.id);
        } catch (e: any) {
          if (e?.code === 'EVENT_FULL' || e?.status === 409) return 'This event is full.';
          if (e?.status === 404) return 'This event is no longer available.';
          return 'Could not book. Check your internet and try again.';
        }
        setLive((list) =>
          list.map((x) =>
            x.id === event.id ? { ...x, going: x.going + 1, seatsLeft: x.seatsLeft === null ? null : Math.max(0, x.seatsLeft - 1) } : x,
          ),
        );
      }
      const note: BookingNote = {
        id: `booking-${event.id}-${Date.now()}`,
        eventId: event.id,
        title: event.title,
        dateLabel: event.dateLabel,
        city: event.city,
        createdAt: new Date().toISOString(),
        read: false,
      };
      change((s) => ({ bookedIds: { ...s.bookedIds, [event.id]: true }, notes: [note, ...s.notes] }));
      return null;
    },
    [userId, change],
  );

  const readNote = useCallback((id: string) => change((s) => ({ ...s, notes: s.notes.map((n) => (n.id === id ? { ...n, read: true } : n)) })), [change]);
  const readAllNotes = useCallback(() => change((s) => ({ ...s, notes: s.notes.map((n) => ({ ...n, read: true })) })), [change]);
  const removeNote = useCallback((id: string) => change((s) => ({ ...s, notes: s.notes.filter((n) => n.id !== id) })), [change]);

  const value = useMemo<Value>(
    () => ({
      events,
      places,
      bookedIds: saved.bookedIds,
      notes: saved.notes,
      unreadNotes: saved.notes.filter((n) => !n.read).length,
      refresh,
      book,
      readNote,
      readAllNotes,
      removeNote,
    }),
    [events, places, saved, refresh, book, readNote, readAllNotes, removeNote],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function usePulseEvents() {
  const value = useContext(Context);
  if (!value) throw new Error('usePulseEvents must be used within PulseEventsProvider');
  return value;
}
