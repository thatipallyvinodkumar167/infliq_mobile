import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Image,
  Dimensions,
  StatusBar,
  SafeAreaView,
} from 'react-native';
import {
  Phone,
  PhoneOff,
  Mic,
  MicOff,
  Video,
  VideoOff,
  PhoneCall,
  Volume2,
  VolumeX,
} from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';

function loadRTCView(): any {
  try {
    return require('@livekit/react-native-webrtc').RTCView;
  } catch {
    try {
      return require('react-native-webrtc').RTCView;
    } catch {
      return null;
    }
  }
}
import CallService, { CallState, CallUser } from '../services/callService';

const { width, height } = Dimensions.get('window');

interface CallScreenProps {
  callState: CallState;
  onEndCall: () => void;
  onToggleMute: () => void;
  onToggleVideo: () => void;
  onAnswer?: () => void;
  onReject?: () => void;
  onToggleSpeaker?: () => void;
  onSwitchCamera?: () => void;
}

const CallScreen: React.FC<CallScreenProps> = ({
  callState,
  onEndCall,
  onToggleMute,
  onToggleVideo,
  onAnswer,
  onReject,
  onToggleSpeaker,
  onSwitchCamera,
}) => {
  const [callDuration, setCallDuration] = useState(0);

  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | undefined;
    
    if (callState.isConnected && callState.callStartTime) {
      interval = setInterval(() => {
        const duration = Math.floor((Date.now() - callState.callStartTime!.getTime()) / 1000);
        setCallDuration(duration);
      }, 1000);
    }

    return () => {
      if (interval) {
        clearInterval(interval);
      }
    };
  }, [callState.isConnected, callState.callStartTime]);

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const renderIncomingCall = () => (
    <LinearGradient
      colors={['#667eea', '#764ba2']}
      style={styles.incomingCallContainer}
    >
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle="light-content" />
        
        <View style={styles.incomingCallContent}>
          <Text style={styles.incomingCallLabel}>
            {callState.callType === 'video' ? 'Video Call' : 'Voice Call'}
          </Text>
          
          <View style={styles.callerInfo}>
            <Image
              source={{ uri: callState.remoteUser?.avatar }}
              style={styles.callerAvatar}
            />
            <Text style={styles.callerName}>
              {callState.remoteUser?.name || 'Unknown Caller'}
            </Text>
            <Text style={styles.incomingText}>Incoming call...</Text>
          </View>
          
          <View style={styles.incomingCallActions}>
            <TouchableOpacity
              style={[styles.callButton, styles.rejectButton]}
              onPress={onReject}
            >
              <PhoneOff size={28} color="#fff" />
            </TouchableOpacity>
            
            <TouchableOpacity
              style={[styles.callButton, styles.acceptButton]}
              onPress={onAnswer}
            >
              <Phone size={28} color="#fff" />
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    </LinearGradient>
  );

  const renderOutgoingCall = () => (
    <LinearGradient
      colors={['#2980B9', '#6BB6FF']}
      style={styles.outgoingCallContainer}
    >
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle="light-content" />
        
        <View style={styles.outgoingCallContent}>
          <Text style={styles.outgoingCallLabel}>
            {callState.callType === 'video' ? 'Video Call' : 'Voice Call'}
          </Text>
          
          <View style={styles.callerInfo}>
            <Image
              source={{ uri: callState.remoteUser?.avatar }}
              style={styles.callerAvatar}
            />
            <Text style={styles.callerName}>
              {callState.remoteUser?.name || 'Unknown User'}
            </Text>
            <Text style={styles.callingText}>
              {callState.isConnected ? 'Connected' : 'Calling...'}
            </Text>
          </View>
          
          <View style={styles.outgoingCallActions}>
            <TouchableOpacity
              style={[styles.callButton, styles.endCallButton]}
              onPress={onEndCall}
            >
              <PhoneOff size={28} color="#fff" />
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    </LinearGradient>
  );

  const renderActiveCall = () => {
    const isVideoCall = callState.callType === 'video';
    const VideoView = loadRTCView();
    
    return (
      <View style={styles.activeCallContainer}>
        <StatusBar barStyle="light-content" />
        
        {/* Video Views */}
        {isVideoCall && VideoView && (
          <>
            {callState.remoteStream && (
              <VideoView
                streamURL={callState.remoteStream.toURL()}
                style={styles.remoteVideo}
                objectFit="cover"
                mirror={false}
              />
            )}
            
            {/* Local Video (Picture-in-Picture) */}
            {callState.localStream && !callState.isVideoOff && (
              <View style={styles.localVideoContainer}>
                <VideoView
                  streamURL={callState.localStream.toURL()}
                  style={styles.localVideo}
                  objectFit="cover"
                  mirror={true}
                />
              </View>
            )}
          </>
        )}
        
        {/* Audio Call or Video Call Overlay */}
        {!isVideoCall || !callState.remoteStream ? (
          <LinearGradient
            colors={['#134E5E', '#71B280']}
            style={styles.audioCallOverlay}
          >
            <View style={styles.audioCallContent}>
              <Image
                source={{ uri: callState.remoteUser?.avatar }}
                style={styles.activeCallAvatar}
              />
              <Text style={styles.activeCallName}>
                {callState.remoteUser?.name || 'Unknown User'}
              </Text>
              <Text style={styles.callDuration}>
                {formatDuration(callDuration)}
              </Text>
            </View>
          </LinearGradient>
        ) : (
          <View style={styles.videoCallOverlay}>
            <SafeAreaView style={styles.videoCallHeader}>
              <Text style={styles.videoCallName}>
                {callState.remoteUser?.name || 'Unknown User'}
              </Text>
              <Text style={styles.videoCallDuration}>
                {formatDuration(callDuration)}
              </Text>
            </SafeAreaView>
          </View>
        )}
        
        {/* Call Controls */}
        <SafeAreaView style={styles.callControlsContainer}>
          <View style={styles.callControls}>
            <TouchableOpacity style={[styles.controlButton, callState.isSpeaker && styles.activeControlButton]} onPress={onToggleSpeaker}>
              {callState.isSpeaker ? <Volume2 size={24} color="#fff" /> : <VolumeX size={24} color="#fff" />}
            </TouchableOpacity>
            {/* Mute Button */}
            <TouchableOpacity
              style={[
                styles.controlButton,
                callState.isMuted && styles.activeControlButton,
              ]}
              onPress={onToggleMute}
            >
              {callState.isMuted ? (
                <MicOff size={24} color="#fff" />
              ) : (
                <Mic size={24} color="#fff" />
              )}
            </TouchableOpacity>
            
            {/* End Call Button */}
            <TouchableOpacity
              style={[styles.controlButton, styles.endCallControlButton]}
              onPress={onEndCall}
            >
              <PhoneOff size={28} color="#fff" />
            </TouchableOpacity>
            
            {/* Video Toggle Button */}
            {isVideoCall && onSwitchCamera && (
              <TouchableOpacity style={styles.controlButton} onPress={onSwitchCamera}>
                <Video size={24} color="#fff" />
              </TouchableOpacity>
            )}
            {isVideoCall && (
              <TouchableOpacity
                style={[
                  styles.controlButton,
                  callState.isVideoOff && styles.activeControlButton,
                ]}
                onPress={onToggleVideo}
              >
                {callState.isVideoOff ? (
                  <VideoOff size={24} color="#fff" />
                ) : (
                  <Video size={24} color="#fff" />
                )}
              </TouchableOpacity>
            )}
          </View>
        </SafeAreaView>
      </View>
    );
  };

  if (callState.isIncoming) {
    return renderIncomingCall();
  }
  
  if (callState.isOutgoing && !callState.isConnected) {
    return renderOutgoingCall();
  }
  
  if (callState.isInCall || callState.isConnected) {
    return renderActiveCall();
  }

  return null;
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  
  // Incoming Call Styles
  incomingCallContainer: {
    flex: 1,
    width,
    height,
  },
  incomingCallContent: {
    flex: 1,
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 60,
  },
  incomingCallLabel: {
    fontSize: 18,
    color: '#fff',
    fontWeight: '500',
    opacity: 0.9,
  },
  callerInfo: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
  },
  callerAvatar: {
    width: 150,
    height: 150,
    borderRadius: 75,
    marginBottom: 24,
    borderWidth: 4,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  activeCallAvatar: {
    width: 120,
    height: 120,
    borderRadius: 60,
    marginBottom: 20,
    borderWidth: 3,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  callerName: {
    fontSize: 28,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 8,
    textAlign: 'center',
  },
  activeCallName: {
    fontSize: 24,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 8,
    textAlign: 'center',
  },
  incomingText: {
    fontSize: 16,
    color: '#fff',
    opacity: 0.8,
  },
  callingText: {
    fontSize: 16,
    color: '#fff',
    opacity: 0.8,
  },
  incomingCallActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '60%',
  },
  
  // Outgoing Call Styles
  outgoingCallContainer: {
    flex: 1,
    width,
    height,
  },
  outgoingCallContent: {
    flex: 1,
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 60,
  },
  outgoingCallLabel: {
    fontSize: 18,
    color: '#fff',
    fontWeight: '500',
    opacity: 0.9,
  },
  outgoingCallActions: {
    alignItems: 'center',
  },
  
  // Active Call Styles
  activeCallContainer: {
    flex: 1,
    backgroundColor: '#000',
  },
  audioCallOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  audioCallContent: {
    alignItems: 'center',
  },
  callDuration: {
    fontSize: 18,
    color: '#fff',
    fontWeight: '500',
    opacity: 0.9,
  },
  
  // Video Call Styles
  remoteVideo: {
    flex: 1,
    backgroundColor: '#000',
  },
  localVideoContainer: {
    position: 'absolute',
    top: 60,
    right: 20,
    width: 120,
    height: 160,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  localVideo: {
    flex: 1,
  },
  videoCallOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    pointerEvents: 'none',
  },
  videoCallHeader: {
    alignItems: 'center',
    paddingTop: 20,
  },
  videoCallName: {
    fontSize: 20,
    fontWeight: '600',
    color: '#fff',
    textShadowColor: 'rgba(0, 0, 0, 0.5)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  videoCallDuration: {
    fontSize: 14,
    color: '#fff',
    opacity: 0.9,
    marginTop: 4,
    textShadowColor: 'rgba(0, 0, 0, 0.5)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  
  // Call Controls
  callControlsContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    paddingBottom: 20,
    paddingTop: 20,
  },
  callControls: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  controlButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginHorizontal: 20,
  },
  activeControlButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.4)',
  },
  endCallControlButton: {
    backgroundColor: '#FF3B30',
    width: 64,
    height: 64,
    borderRadius: 32,
  },
  
  // Call Buttons
  callButton: {
    width: 70,
    height: 70,
    borderRadius: 35,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  acceptButton: {
    backgroundColor: '#4CAF50',
  },
  rejectButton: {
    backgroundColor: '#FF3B30',
  },
  endCallButton: {
    backgroundColor: '#FF3B30',
  },
});

export default CallScreen;