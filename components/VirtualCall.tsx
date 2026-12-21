import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  Platform,
  Alert,
  StatusBar,
  SafeAreaView,
} from 'react-native';
import {
  Phone,
  PhoneOff,
  Video as VideoIcon,
  VideoOff,
  Mic,
  MicOff,
  RotateCcw,
  Volume2,
  VolumeX,
  MessageCircle,
  MoreVertical,
  X,
} from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

const { width, height } = Dimensions.get('window');

interface VirtualCallProps {
  isVisible: boolean;
  onClose: () => void;
  callType: 'audio' | 'video';
  participant: {
    id: string;
    name: string;
    avatar: string;
    isOnline: boolean;
  };
  isIncoming?: boolean;
}

interface CallState {
  isConnected: boolean;
  isMuted: boolean;
  isVideoEnabled: boolean;
  isSpeakerOn: boolean;
  isCameraFlipped: boolean;
  duration: number;
  quality: 'good' | 'poor' | 'excellent';
}

const VirtualCall: React.FC<VirtualCallProps> = ({
  isVisible,
  onClose,
  callType,
  participant,
  isIncoming = false,
}) => {
  const [callState, setCallState] = useState<CallState>({
    isConnected: false,
    isMuted: false,
    isVideoEnabled: callType === 'video',
    isSpeakerOn: false,
    isCameraFlipped: false,
    duration: 0,
    quality: 'good',
  });

  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const [cameraType, setCameraType] = useState<'front' | 'back'>('front');

  const localVideoRef = useRef<View>(null);
  const remoteVideoRef = useRef<View>(null);
  const durationInterval = useRef<ReturnType<typeof setInterval> | null>(null);

  // Animation values
  const callButtonScale = useSharedValue(1);
  const controlsOpacity = useSharedValue(0);
  const participantInfoOpacity = useSharedValue(1);

  // Request permissions on mount
  useEffect(() => {
    (async () => {
      if (callType === 'video') {
        // Simulate permission request
        setHasPermission(true);
        
        // In a real app, you would request actual permissions here
        // const { status } = await Camera.requestCameraPermissionsAsync();
        // setHasPermission(status === 'granted');
      }
    })();
  }, [callType]);

  // Handle incoming call
  useEffect(() => {
    if (isIncoming && isVisible) {
      // Simulate incoming call behavior
      setTimeout(() => {
        setCallState(prev => ({ ...prev, isConnected: true }));
        startCallTimer();
      }, 2000);
    }
  }, [isIncoming, isVisible]);

  // Start call timer
  const startCallTimer = useCallback(() => {
    durationInterval.current = setInterval(() => {
      setCallState((prev: CallState) => ({
        ...prev,
        duration: prev.duration + 1,
      }));
    }, 1000);
  }, []);

  // Cleanup timer on unmount
  useEffect(() => {
    return () => {
      if (durationInterval.current) {
        clearInterval(durationInterval.current);
      }
    };
  }, []);

  // Animated styles
  const callButtonAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: callButtonScale.value }],
  }));

  const controlsAnimatedStyle = useAnimatedStyle(() => ({
    opacity: controlsOpacity.value,
  }));

  const participantInfoAnimatedStyle = useAnimatedStyle(() => ({
    opacity: participantInfoOpacity.value,
  }));

  // Handle call actions
  const handleCallAction = useCallback((action: string) => {
    switch (action) {
      case 'answer':
        setCallState(prev => ({ ...prev, isConnected: true }));
        startCallTimer();
        callButtonScale.value = withSpring(1.2, {}, () => {
          callButtonScale.value = withSpring(1);
        });
        break;
      
      case 'hangup':
        if (durationInterval.current) {
          clearInterval(durationInterval.current);
        }
        onClose();
        break;
      
      case 'mute':
        setCallState(prev => ({ ...prev, isMuted: !prev.isMuted }));
        break;
      
      case 'video':
        setCallState(prev => ({ ...prev, isVideoEnabled: !prev.isVideoEnabled }));
        break;
      
      case 'speaker':
        setCallState(prev => ({ ...prev, isSpeakerOn: !prev.isSpeakerOn }));
        break;
      
      case 'flip':
        setCameraType(prev => prev === 'front' ? 'back' : 'front');
        setCallState(prev => ({ ...prev, isCameraFlipped: !prev.isCameraFlipped }));
        break;
    }
  }, [onClose, startCallTimer]);

  // Format duration
  const formatDuration = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Show controls after connection
  useEffect(() => {
    if (callState.isConnected) {
      controlsOpacity.value = withTiming(1, { duration: 500 });
      participantInfoOpacity.value = withTiming(0.7, { duration: 500 });
    }
  }, [callState.isConnected]);

  if (!isVisible) return null;

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" />
      
      {/* Background */}
      <View style={styles.background}>
        {callType === 'video' && callState.isVideoEnabled ? (
          <View style={styles.videoBackground}>
            {/* Remote video would go here in real implementation */}
            <View style={styles.remoteVideoPlaceholder}>
              <Text style={styles.remoteVideoText}>Remote Video</Text>
            </View>
          </View>
        ) : (
          <LinearGradient
            colors={['#1a1a1a', '#2d2d2d', '#1a1a1a']}
            style={styles.gradientBackground}
          />
        )}
      </View>

      {/* Participant Info */}
      <Animated.View style={[styles.participantInfo, participantInfoAnimatedStyle]}>
        <View style={styles.avatarContainer}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {participant.name.charAt(0).toUpperCase()}
            </Text>
          </View>
          {participant.isOnline && <View style={styles.onlineIndicator} />}
        </View>
        
        <Text style={styles.participantName}>{participant.name}</Text>
        
        {callState.isConnected ? (
          <Text style={styles.callStatus}>
            {formatDuration(callState.duration)} • {callState.quality}
          </Text>
        ) : (
          <Text style={styles.callStatus}>
            {isIncoming ? 'Incoming call...' : 'Calling...'}
          </Text>
        )}
      </Animated.View>

      {/* Local Video (Picture in Picture) */}
      {callType === 'video' && callState.isVideoEnabled && callState.isConnected && (
        <View style={styles.localVideoContainer}>
          <View style={styles.localVideoPlaceholder}>
            <VideoIcon size={32} color="#fff" style={{ opacity: 0.5, marginBottom: 8 }} />
            <Text style={styles.localVideoText}>
              {hasPermission ? 'Camera Active' : 'Camera Access Required'}
            </Text>
            <Text style={styles.cameraTypeText}>{cameraType} camera</Text>
          </View>
        </View>
      )}

      {/* Call Controls */}
      <Animated.View style={[styles.controls, controlsAnimatedStyle]}>
        <View style={styles.controlRow}>
          {/* Mute Button */}
          <TouchableOpacity
            style={[styles.controlButton, callState.isMuted && styles.controlButtonActive]}
            onPress={() => handleCallAction('mute')}
          >
            {callState.isMuted ? (
              <MicOff size={24} color="#fff" />
            ) : (
              <Mic size={24} color="#fff" />
            )}
          </TouchableOpacity>

          {/* Speaker Button */}
          <TouchableOpacity
            style={[styles.controlButton, callState.isSpeakerOn && styles.controlButtonActive]}
            onPress={() => handleCallAction('speaker')}
          >
            {callState.isSpeakerOn ? (
              <VolumeX size={24} color="#fff" />
            ) : (
              <Volume2 size={24} color="#fff" />
            )}
          </TouchableOpacity>

          {/* Video Toggle (only for video calls) */}
          {callType === 'video' && (
            <TouchableOpacity
              style={[styles.controlButton, !callState.isVideoEnabled && styles.controlButtonActive]}
              onPress={() => handleCallAction('video')}
            >
              {callState.isVideoEnabled ? (
                <VideoIcon size={24} color="#fff" />
              ) : (
                <VideoOff size={24} color="#fff" />
              )}
            </TouchableOpacity>
          )}

          {/* Flip Camera (only for video calls) */}
          {callType === 'video' && callState.isVideoEnabled && hasPermission && (
            <TouchableOpacity
              style={styles.controlButton}
              onPress={() => handleCallAction('flip')}
            >
              <RotateCcw size={24} color="#fff" />
            </TouchableOpacity>
          )}
        </View>

        {/* Main Call Button */}
        <View style={styles.mainCallButtonContainer}>
          {!callState.isConnected && isIncoming ? (
            <View style={styles.incomingCallButtons}>
              <TouchableOpacity
                style={[styles.callButton, styles.declineButton]}
                onPress={() => handleCallAction('hangup')}
              >
                <PhoneOff size={32} color="#fff" />
              </TouchableOpacity>
              
              <TouchableOpacity
                style={[styles.callButton, styles.answerButton]}
                onPress={() => handleCallAction('answer')}
              >
                <Phone size={32} color="#fff" />
              </TouchableOpacity>
            </View>
          ) : (
            <Animated.View style={callButtonAnimatedStyle}>
              <TouchableOpacity
                style={[styles.callButton, styles.hangupButton]}
                onPress={() => handleCallAction('hangup')}
              >
                <PhoneOff size={32} color="#fff" />
              </TouchableOpacity>
            </Animated.View>
          )}
        </View>

        {/* Additional Options */}
        <View style={styles.additionalOptions}>
          <TouchableOpacity style={styles.optionButton}>
            <MessageCircle size={20} color="#fff" />
          </TouchableOpacity>
          
          <TouchableOpacity style={styles.optionButton}>
            <MoreVertical size={20} color="#fff" />
          </TouchableOpacity>
        </View>
      </Animated.View>

      {/* Close Button */}
      <TouchableOpacity style={styles.closeButton} onPress={onClose}>
        <X size={24} color="#fff" />
      </TouchableOpacity>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  background: {
    ...StyleSheet.absoluteFillObject,
  },
  videoBackground: {
    flex: 1,
  },
  remoteVideoPlaceholder: {
    flex: 1,
    backgroundColor: '#1a1a1a',
    justifyContent: 'center',
    alignItems: 'center',
  },
  remoteVideoText: {
    color: '#fff',
    fontSize: 18,
    opacity: 0.7,
  },
  gradientBackground: {
    flex: 1,
  },
  participantInfo: {
    alignItems: 'center',
    paddingTop: 60,
    paddingHorizontal: 20,
  },
  avatarContainer: {
    position: 'relative',
    marginBottom: 20,
  },
  avatar: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#3897f0',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 4,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  avatarText: {
    fontSize: 48,
    fontWeight: 'bold',
    color: '#fff',
  },
  onlineIndicator: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#4CAF50',
    borderWidth: 3,
    borderColor: '#000',
  },
  participantName: {
    fontSize: 24,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 8,
  },
  callStatus: {
    fontSize: 16,
    color: '#fff',
    opacity: 0.8,
  },
  localVideoContainer: {
    position: 'absolute',
    top: 100,
    right: 20,
    width: 120,
    height: 160,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  localVideoPlaceholder: {
    flex: 1,
    backgroundColor: '#2d2d2d',
    justifyContent: 'center',
    alignItems: 'center',
  },
  localVideoText: {
    color: '#fff',
    fontSize: 12,
    opacity: 0.7,
    textAlign: 'center',
    paddingHorizontal: 8,
  },
  cameraTypeText: {
    color: '#fff',
    fontSize: 10,
    opacity: 0.5,
    textAlign: 'center',
    marginTop: 4,
  },
  controls: {
    position: 'absolute',
    bottom: 50,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
  },
  controlRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 40,
  },
  controlButton: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  controlButtonActive: {
    backgroundColor: '#ff4444',
  },
  mainCallButtonContainer: {
    alignItems: 'center',
    marginBottom: 30,
  },
  incomingCallButtons: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    width: 200,
  },
  callButton: {
    width: 70,
    height: 70,
    borderRadius: 35,
    justifyContent: 'center',
    alignItems: 'center',
  },
  answerButton: {
    backgroundColor: '#4CAF50',
  },
  declineButton: {
    backgroundColor: '#ff4444',
  },
  hangupButton: {
    backgroundColor: '#ff4444',
  },
  additionalOptions: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 30,
  },
  optionButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeButton: {
    position: 'absolute',
    top: 50,
    right: 20,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
});

export default VirtualCall; 