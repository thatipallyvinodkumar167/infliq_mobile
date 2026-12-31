import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onPauseAllPlayback } from '../services/media/playbackManager';

interface PostAudioContextValue {
  activePostId: string | null;
  muted: boolean;
  setActivePostId: (postId: string | null) => void;
  toggleMute: () => void;
}

const PostAudioContext = createContext<PostAudioContextValue | null>(null);

export function PostAudioProvider({ children }: { children: React.ReactNode }) {
  const [activePostId, setActivePostId] = useState<string | null>('post-1');
  const [muted, setMuted] = useState<boolean>(false);

  useEffect(() => {
    return onPauseAllPlayback(() => {
      setActivePostId(null);
    });
  }, []);

  const toggleMute = useCallback(() => {
    setMuted((m) => !m);
  }, []);

  const value = useMemo(
    () => ({ activePostId, muted, setActivePostId, toggleMute }),
    [activePostId, muted, toggleMute],
  );

  return <PostAudioContext.Provider value={value}>{children}</PostAudioContext.Provider>;
}

export function usePostAudio() {
  const ctx = useContext(PostAudioContext);
  if (!ctx) throw new Error('usePostAudio must be used within PostAudioProvider');
  return ctx;
}
