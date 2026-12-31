// @ts-nocheck
let appStateHandler: ((state: string) => void) | null = null;

jest.mock('react-native', () => ({
  AppState: {
    currentState: 'active',
    addEventListener: jest.fn((_event: string, cb: (state: string) => void) => {
      appStateHandler = cb;
      return { remove: jest.fn() };
    }),
  },
}));

import {
  claimPlayback,
  isAppInForeground,
  onPauseAllPlayback,
  pauseAllPlayback,
  releasePlayback,
} from '../media/playbackManager';

describe('Centralized video/audio playbackManager', () => {
  beforeEach(() => {
    pauseAllPlayback();
    appStateHandler?.('active');
    jest.clearAllMocks();
  });

  it('pauses the previous player whenever a new player claims playback', () => {
    const pauseReel = jest.fn();
    const pauseVision = jest.fn();

    claimPlayback('reel-1', pauseReel);
    expect(pauseReel).not.toHaveBeenCalled();

    claimPlayback('vision-1', pauseVision);
    expect(pauseReel).toHaveBeenCalledTimes(1);
    expect(pauseVision).not.toHaveBeenCalled();

    releasePlayback('vision-1');
  });

  it('pauses active player and notifies subscribers on pauseAllPlayback', () => {
    const pauseShort = jest.fn();
    const onPauseListener = jest.fn();
    const unsub = onPauseAllPlayback(onPauseListener);

    claimPlayback('short-1', pauseShort);
    pauseAllPlayback();

    expect(pauseShort).toHaveBeenCalledTimes(1);
    expect(onPauseListener).toHaveBeenCalledTimes(1);
    unsub();
  });

  it('pauses all playback when AppState goes to background and does not auto-resume on active', () => {
    const pauseReel = jest.fn();
    const onPauseListener = jest.fn();
    const unsub = onPauseAllPlayback(onPauseListener);

    claimPlayback('reel-2', pauseReel);
    expect(isAppInForeground()).toBe(true);

    appStateHandler?.('background');
    expect(isAppInForeground()).toBe(false);
    expect(pauseReel).toHaveBeenCalledTimes(1);
    expect(onPauseListener).toHaveBeenCalledTimes(1);

    // Returning to foreground must not auto-resume
    appStateHandler?.('active');
    expect(isAppInForeground()).toBe(true);
    expect(onPauseListener).toHaveBeenCalledTimes(1);
    unsub();
  });
});
