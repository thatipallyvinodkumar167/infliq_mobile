import { useCallback, useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type SetState<T> = (partial: Partial<T> | ((state: T) => Partial<T>)) => void;
export type GetState<T> = () => T;

export interface StoreApi<T> {
  getState: GetState<T>;
  setState: SetState<T>;
  subscribe: (listener: () => void) => () => void;
}

export function createStore<T extends object>(
  initializer: (set: SetState<T>, get: GetState<T>) => T,
  persistOptions?: {
    key: string;
    partialize?: (state: T) => Record<string, unknown>;
  },
): StoreApi<T> {
  let state: T;
  const listeners = new Set<() => void>();

  const getState: GetState<T> = () => state;

  const setState: SetState<T> = (partial) => {
    const nextPatch = typeof partial === 'function' ? partial(state) : partial;
    if (!nextPatch || typeof nextPatch !== 'object') return;
    const nextState = { ...state, ...nextPatch };
    state = nextState;
    listeners.forEach((l) => l());

    if (persistOptions) {
      const toSave = persistOptions.partialize
        ? persistOptions.partialize(state)
        : (state as unknown as Record<string, unknown>);
      AsyncStorage.setItem(persistOptions.key, JSON.stringify(toSave)).catch(() => {});
    }
  };

  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };

  state = initializer(setState, getState);

  if (persistOptions) {
    AsyncStorage.getItem(persistOptions.key)
      .then((raw) => {
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          state = { ...state, ...parsed };
          listeners.forEach((l) => l());
        }
      })
      .catch(() => {});
  }

  return { getState, setState, subscribe };
}

export function useStore<T extends object, U>(
  store: StoreApi<T>,
  selector: (state: T) => U,
): U {
  const getSnapshot = useCallback(() => selector(store.getState()), [store, selector]);
  return useSyncExternalStore(store.subscribe, getSnapshot, getSnapshot);
}
