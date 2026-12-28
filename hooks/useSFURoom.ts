import { useCallback, useEffect, useState } from 'react';
import SFUService, { type SFUQuality, type SFUState } from '../services/sfuService';

export function useSFURoom(autoRoomId?: string) {
  const sfu = SFUService.getInstance();
  const [state, setState] = useState<SFUState>(sfu.getState());

  useEffect(() => {
    const unsub = sfu.subscribe(setState);
    if (autoRoomId) {
      sfu.joinRoom(autoRoomId);
    }
    return () => {
      unsub();
      if (autoRoomId) {
        sfu.leaveRoom();
      }
    };
  }, [autoRoomId, sfu]);

  const joinRoom = useCallback(
    (roomId: string, opts?: { publishAudio?: boolean; publishVideo?: boolean }) =>
      sfu.joinRoom(roomId, opts),
    [sfu],
  );
  const leaveRoom = useCallback(() => sfu.leaveRoom(), [sfu]);
  const togglePublishAudio = useCallback(() => sfu.togglePublishAudio(), [sfu]);
  const togglePublishVideo = useCallback(() => sfu.togglePublishVideo(), [sfu]);
  const switchCamera = useCallback(() => sfu.switchCamera(), [sfu]);
  const setPreferredQuality = useCallback((q: SFUQuality) => sfu.setPreferredQuality(q), [sfu]);

  return {
    ...state,
    RTCViewComponent: sfu.getRTCView(),
    joinRoom,
    leaveRoom,
    togglePublishAudio,
    togglePublishVideo,
    switchCamera,
    setPreferredQuality,
  };
}
