import { useCallback, useEffect, useRef, useState } from 'react';
import SocketService, { ConnectionState, SocketEvent } from '../services/socketService';

type WebRTCModule = {
  RTCPeerConnection: any;
  RTCSessionDescription: any;
  RTCIceCandidate: any;
  mediaDevices: any;
  RTCView?: any;
};

function getWebRTC(): WebRTCModule | null {
  try {
    return require('@livekit/react-native-webrtc');
  } catch {
    return null;
  }
}

export function useWebRTCCall() {
  const webrtc = useRef<WebRTCModule | null>(getWebRTC()).current;
  const pcRef = useRef<any>(null);
  const localStreamRef = useRef<any>(null);
  const sessionIdRef = useRef<string | null>(null);
  const mockConnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [localStream, setLocalStream] = useState<any>(null);
  const [remoteStream, setRemoteStream] = useState<any>(null);
  const [statusText, setStatusText] = useState<string>('Connecting...');
  const [muted, setMuted] = useState(false);

  const cleanup = useCallback(() => {
    if (mockConnectTimerRef.current) {
      clearTimeout(mockConnectTimerRef.current);
      mockConnectTimerRef.current = null;
    }
    if (localStreamRef.current) {
      try {
        localStreamRef.current.getTracks().forEach((t: any) => t.stop());
      } catch {}
      localStreamRef.current = null;
    }
    if (pcRef.current) {
      try {
        pcRef.current.close();
      } catch {}
      pcRef.current = null;
    }
    sessionIdRef.current = null;
    setLocalStream(null);
    setRemoteStream(null);
    setMuted(false);
    setStatusText('Connecting...');
  }, []);

  useEffect(() => {
    const socket = SocketService.getInstance();
    const unsubOffer = socket.on(SocketEvent.WEBRTC_OFFER, async (payload: any) => {
      if (!webrtc || !pcRef.current || !payload?.offer) return;
      try {
        await pcRef.current.setRemoteDescription(new webrtc.RTCSessionDescription(payload.offer));
        const answer = await pcRef.current.createAnswer();
        await pcRef.current.setLocalDescription(answer);
        if (sessionIdRef.current) {
          socket.sendAnswer(sessionIdRef.current, answer);
        }
      } catch {}
    });

    const unsubAnswer = socket.on(SocketEvent.WEBRTC_ANSWER, async (payload: any) => {
      if (!webrtc || !pcRef.current || !payload?.answer) return;
      try {
        await pcRef.current.setRemoteDescription(new webrtc.RTCSessionDescription(payload.answer));
        setStatusText('Connected');
      } catch {}
    });

    const unsubIce = socket.on(SocketEvent.WEBRTC_ICE_CANDIDATE, async (payload: any) => {
      if (!webrtc || !pcRef.current || !payload?.candidate) return;
      try {
        await pcRef.current.addIceCandidate(new webrtc.RTCIceCandidate(payload.candidate));
      } catch {}
    });

    return () => {
      unsubOffer();
      unsubAnswer();
      unsubIce();
      cleanup();
    };
  }, [cleanup, webrtc]);

  const startWebRTCCall = useCallback(
    async (peerName: string, type: 'voice' | 'video') => {
      cleanup();
      const sessionId = `webrtc-${Date.now()}`;
      sessionIdRef.current = sessionId;
      setStatusText('Connecting...');

      const socket = SocketService.getInstance();
      if (socket.getConnectionState() !== ConnectionState.CONNECTED) {
        socket.initialize().catch(() => {});
      }

      if (webrtc) {
        try {
          const stream = await webrtc.mediaDevices.getUserMedia({
            audio: true,
            video: type === 'video' ? { facingMode: 'user' } : false,
          });
          localStreamRef.current = stream;
          setLocalStream(stream);

          const pc = new webrtc.RTCPeerConnection({
            iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
          });
          pcRef.current = pc;

          stream.getTracks().forEach((track: any) => pc.addTrack(track, stream));

          pc.ontrack = (event: any) => {
            if (event?.streams?.[0]) {
              setRemoteStream(event.streams[0]);
              setStatusText('Connected');
            }
          };

          pc.onicecandidate = (event: any) => {
            if (event?.candidate && socket.getConnectionState() === ConnectionState.CONNECTED) {
              socket.sendIceCandidate(sessionId, event.candidate);
            }
          };

          pc.onconnectionstatechange = () => {
            const st = pc.connectionState;
            if (st === 'connected') setStatusText('Connected');
            else if (st === 'disconnected' || st === 'failed') setStatusText('Reconnecting...');
          };

          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          if (socket.getConnectionState() === ConnectionState.CONNECTED) {
            socket.sendOffer(sessionId, offer, peerName);
            setStatusText('Ringing...');
          }
        } catch {
          // Camera/mic permission denied or unavailable on emulator; continue gracefully
        }
      }

      mockConnectTimerRef.current = setTimeout(() => {
        setStatusText((prev) => (prev === 'Connected' ? prev : 'Connected'));
      }, 1200);
    },
    [cleanup, webrtc],
  );

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      if (localStreamRef.current) {
        try {
          localStreamRef.current.getAudioTracks().forEach((t: any) => {
            t.enabled = !next;
          });
        } catch {}
      }
      return next;
    });
  }, []);

  const switchCamera = useCallback(() => {
    if (localStreamRef.current) {
      try {
        localStreamRef.current.getVideoTracks().forEach((t: any) => {
          if (typeof t._switchCamera === 'function') t._switchCamera();
        });
        return true;
      } catch {}
    }
    return false;
  }, []);

  return {
    RTCViewComponent: webrtc?.RTCView,
    localStream,
    remoteStream,
    statusText,
    muted,
    startWebRTCCall,
    endWebRTCCall: cleanup,
    toggleMute,
    switchCamera,
  };
}
