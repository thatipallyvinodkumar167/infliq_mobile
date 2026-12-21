import React, { useEffect, useState } from 'react';
import { Alert } from 'react-native';
import CallService, { CallState } from '../services/callService';
import CallScreen from './CallScreen';
import { useAuth } from '../hooks/useAuth';
// Removed unused test utility

interface CallManagerProps {
  children: React.ReactNode;
  socket?: any;
}

const CallManager: React.FC<CallManagerProps> = ({ children, socket }) => {
  const { user } = useAuth();
  const [callState, setCallState] = useState<CallState>({
    isInCall: false,
    isIncoming: false,
    isOutgoing: false,
    callType: 'audio',
    isConnected: false,
    isMuted: false,
    isVideoOff: false,
    isSpeaker: false,
  });

  const callService = CallService.getInstance();

  useEffect(() => {
    if (user) {
      console.log('CallManager: Initializing CallService for user:', user.name);
      callService.initialize(user.id);
      callService.setCallStateCallback((state) => {
        setCallState(state);
        if (state.unavailable) Alert.alert('Calls', state.unavailable);
      });
    }
  }, [user]);

  const handleAnswerCall = async () => {
    try {
      const success = await callService.answerCall();
      if (!success) {
        console.error('Failed to answer call');
      }
    } catch (error) {
      console.error('Error answering call:', error);
    }
  };

  const handleRejectCall = () => {
    callService.rejectCall();
  };

  const handleEndCall = () => {
    callService.endCall();
  };

  const handleToggleMute = () => {
    callService.toggleMute();
  };

  const handleToggleVideo = () => {
    callService.toggleVideo();
  };

  // Show call screen when in any call state
  if (callState.isInCall || callState.isIncoming || callState.isOutgoing) {
    return (
      <CallScreen
        callState={callState}
        onEndCall={handleEndCall}
        onToggleMute={handleToggleMute}
        onToggleVideo={handleToggleVideo}
        onAnswer={handleAnswerCall}
        onReject={handleRejectCall}
        onToggleSpeaker={() => callService.toggleSpeaker()}
        onSwitchCamera={() => callService.switchCamera()}
      />
    );
  }

  return <>{children}</>;
};

export default CallManager;