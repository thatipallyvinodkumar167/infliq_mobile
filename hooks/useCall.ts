import { useState, useEffect, useCallback, useRef } from 'react';
import CallService, { CallState, CallUser } from '../services/callService';
import SocketService, { SocketEvent } from '../services/socketService';

export interface UseCallOptions {
  userId: string;
}

export interface UseCallReturn {
  callState: CallState;
  initiateCall: (remoteUser: CallUser, type: 'audio' | 'video') => Promise<boolean>;
  answerCall: () => Promise<boolean>;
  rejectCall: () => void;
  endCall: () => void;
  toggleMute: () => void;
  toggleVideo: () => void;
  isConnected: boolean;
  error: Error | null;
}

export function useCall(options: UseCallOptions): UseCallReturn {
  const { userId } = options;
  const [callState, setCallState] = useState<CallState>({
    isInCall: false,
    isIncoming: false,
    isOutgoing: false,
    callType: 'audio',
    isConnected: false,
    isMuted: false,
    isVideoOff: false,
  });
  const [error, setError] = useState<Error | null>(null);

  const callService = CallService.getInstance();
  const socketService = SocketService.getInstance();

  // Initialize call service
  useEffect(() => {
    const initialize = async () => {
      try {
        await callService.initialize(userId);
        callService.setCallStateCallback((state) => {
          setCallState(state);
        });
      } catch (err) {
        setError(err instanceof Error ? err : new Error('Failed to initialize call service'));
        console.error('Error initializing call service:', err);
      }
    };

    initialize();
  }, [userId]);

  // Setup socket listeners for call events
  useEffect(() => {
    const handleIncomingCall = (data: any) => {
      setCallState(prev => ({
        ...prev,
        isIncoming: true,
        isInCall: false,
        remoteUser: {
          id: data.callerId,
          name: data.callerName,
          avatar: data.callerAvatar || '',
        },
        callType: data.type || 'audio',
      }));
    };

    const handleCallAccepted = (data: any) => {
      setCallState(prev => ({
        ...prev,
        isIncoming: false,
        isOutgoing: false,
        isInCall: true,
        isConnected: true,
      }));
    };

    const handleCallRejected = (data: any) => {
      setCallState({
        isInCall: false,
        isIncoming: false,
        isOutgoing: false,
        callType: 'audio',
        isConnected: false,
        isMuted: false,
        isVideoOff: false,
      });
    };

    const handleCallEnded = (data: any) => {
      setCallState({
        isInCall: false,
        isIncoming: false,
        isOutgoing: false,
        callType: 'audio',
        isConnected: false,
        isMuted: false,
        isVideoOff: false,
      });
    };

    const handleCallError = (data: any) => {
      setError(new Error(data.message || 'Call error occurred'));
      setCallState({
        isInCall: false,
        isIncoming: false,
        isOutgoing: false,
        callType: 'audio',
        isConnected: false,
        isMuted: false,
        isVideoOff: false,
      });
    };

    socketService.on(SocketEvent.CALL_INCOMING, handleIncomingCall);
    socketService.on(SocketEvent.CALL_ACCEPTED, handleCallAccepted);
    socketService.on(SocketEvent.CALL_REJECTED, handleCallRejected);
    socketService.on(SocketEvent.CALL_ENDED, handleCallEnded);
    socketService.on(SocketEvent.CALL_ERROR, handleCallError);

    return () => {
      socketService.off(SocketEvent.CALL_INCOMING, handleIncomingCall);
      socketService.off(SocketEvent.CALL_ACCEPTED, handleCallAccepted);
      socketService.off(SocketEvent.CALL_REJECTED, handleCallRejected);
      socketService.off(SocketEvent.CALL_ENDED, handleCallEnded);
      socketService.off(SocketEvent.CALL_ERROR, handleCallError);
    };
  }, [socketService]);

  const initiateCall = useCallback(async (remoteUser: CallUser, type: 'audio' | 'video'): Promise<boolean> => {
    try {
      setError(null);
      const success = await callService.initiateCall(remoteUser, type);
      if (!success) {
        setError(new Error('Failed to initiate call'));
      }
      return success;
    } catch (err) {
      const error = err instanceof Error ? err : new Error('Failed to initiate call');
      setError(error);
      return false;
    }
  }, [callService]);

  const answerCall = useCallback(async (): Promise<boolean> => {
    try {
      setError(null);
      const success = await callService.answerCall();
      if (!success) {
        setError(new Error('Failed to answer call'));
      }
      return success;
    } catch (err) {
      const error = err instanceof Error ? err : new Error('Failed to answer call');
      setError(error);
      return false;
    }
  }, [callService]);

  const rejectCall = useCallback(() => {
    callService.rejectCall();
    setError(null);
  }, [callService]);

  const endCall = useCallback(() => {
    callService.endCall();
    setError(null);
  }, [callService]);

  const toggleMute = useCallback(() => {
    callService.toggleMute();
  }, [callService]);

  const toggleVideo = useCallback(() => {
    callService.toggleVideo();
  }, [callService]);

  return {
    callState,
    initiateCall,
    answerCall,
    rejectCall,
    endCall,
    toggleMute,
    toggleVideo,
    isConnected: socketService.isSignalingConnected(),
    error,
  };
}

