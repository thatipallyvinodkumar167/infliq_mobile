import { useEffect } from 'react';
import { useAudioPlayer } from 'expo-audio';
import type { PostMusic } from '../../data/feedPosts';

interface Props {
  music: PostMusic | null;
  active: boolean;
  muted: boolean;
}

/**
 * Headless audio player for a single post's background music.
 * Plays only when `active && !muted && music?.enabled && music?.audioUrl`.
 */
export function PostAudioPlayer({ music, active, muted }: Props) {
  const source = music?.enabled && music.audioUrl ? music.audioUrl : null;
  const player = useAudioPlayer(source);

  useEffect(() => {
    if (!player) return;
    try {
      player.loop = true;
      player.muted = muted;
      if (active && !muted && source) {
        player.play();
      } else {
        player.pause();
      }
    } catch {
      // Ignore audio session/network errors gracefully in offline dev mode
    }
  }, [player, active, muted, source]);

  useEffect(() => {
    return () => {
      try {
        player?.pause();
      } catch {
        // Ignore cleanup errors
      }
    };
  }, [player]);

  return null;
}
