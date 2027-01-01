import { AppState } from 'react-native';

/**
 * Repeats a light background refresh. It stops while the app is not on screen, and every phone uses a
 * slightly different interval, so many users never ask the server at the same moment.
 */
export function pollWhileActive(task: () => void, everyMs: number): () => void {
  let timer: ReturnType<typeof setTimeout>;
  const next = () => {
    timer = setTimeout(() => {
      if (AppState.currentState === 'active') task();
      next();
    }, everyMs * (0.85 + Math.random() * 0.3));
  };
  next();
  return () => clearTimeout(timer);
}
