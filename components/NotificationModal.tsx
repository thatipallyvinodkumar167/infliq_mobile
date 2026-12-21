import React, { useEffect, useRef, memo, useState, useCallback } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, Platform, ActivityIndicator, RefreshControl } from 'react-native';
import { Image } from 'expo-image';
import { X } from 'lucide-react-native';
import Animated, { 
  useAnimatedStyle, 
  withSpring, 
  useSharedValue,
  withTiming,
  runOnJS,
  Easing
} from 'react-native-reanimated';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import VirtualCall from '../components/VirtualCall';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { notificationsAPI } from '../services/api';

interface NotificationItemProps {
  notification: {
    id: string;
    type: string;
    user: {
      name: string;
      avatar: string;
    };
    content: string;
    time: string;
    image?: string;
  };
}

const NotificationItem = memo(({ notification }: NotificationItemProps) => (
  <Pressable style={styles.notification}>
    <Image 
      source={{ uri: notification.user.avatar }} 
      style={styles.avatar}
      contentFit="cover"
      cachePolicy="memory"
    />
    
    <View style={styles.notificationContent}>
      <View style={styles.textContainer}>
        <Text style={styles.username}>{notification.user.name}</Text>
        <Text style={styles.action}>{notification.content}</Text>
        <Text style={styles.time}>{notification.time}</Text>
      </View>
      
      {notification.image && (
        <Image
          source={{ uri: notification.image }}
          style={styles.contentImage}
          contentFit="cover"
          cachePolicy="memory"
        />
      )}
    </View>
  </Pressable>
));

const NOTIFICATIONS = [
  {
    id: '1',
    type: 'like',
    user: {
      name: 'Sarah Chen',
      avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330',
    },
    content: 'liked your photo',
    time: '2m ago',
    image: 'https://images.unsplash.com/photo-1682687220742-aba13b6e50ba',
  },
  // ... rest of your notifications
];

interface NotificationModalProps {
  visible: boolean;
  onClose: () => void;
}

export const NotificationModal = memo(({ visible, onClose }: NotificationModalProps) => {
  const translateY = useSharedValue(1000);
  const opacity = useSharedValue(0);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load notifications from backend
  const loadNotifications = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setError(null);

      const response = await notificationsAPI.getNotifications();
      setNotifications(response as any[]);
    } catch (err) {
      console.error('Failed to load notifications:', err);
      setError('Failed to load notifications');
      // Fallback to demo data
      setNotifications(NOTIFICATIONS);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  // Load notifications when modal becomes visible
  useEffect(() => {
    if (visible) {
      loadNotifications();
    }
  }, [visible, loadNotifications]);

  useEffect(() => {
    if (visible) {
      opacity.value = withTiming(1, { duration: 200 });
      translateY.value = withSpring(0, {
        damping: 20,
        stiffness: 90
      });
    } else {
      opacity.value = withTiming(0, { duration: 200 });
      translateY.value = withSpring(1000, {
        damping: 20,
        stiffness: 90
      });
    }
  }, [visible]);

  const modalStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  const overlayStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  const [callVisible, setCallVisible] = useState(false);
  const [callType, setCallType] = useState<'audio' | 'video'>('audio');

  const insets = useSafeAreaInsets();

  if (!visible) return null;

  return (
    <View style={StyleSheet.absoluteFill}>
      <Animated.View 
        style={[styles.overlay, overlayStyle]} 
        onTouchStart={() => onClose()}
      />
      <Animated.View style={[styles.modalContainer, modalStyle]}>
        <View style={styles.handle} />
        
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Notifications</Text>
          <Pressable onPress={onClose} style={styles.closeButton}>
            <X size={24} color="#000" />
          </Pressable>
        </View>

        <ScrollView 
          style={[styles.content, { paddingTop: insets.top || 16 }]}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={() => loadNotifications(true)}
              tintColor="#3B82F6"
            />
          }
        >
          {isLoading && notifications.length === 0 ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#3B82F6" />
              <Text style={styles.loadingText}>Loading notifications...</Text>
            </View>
          ) : error && notifications.length === 0 ? (
            <View style={styles.errorContainer}>
              <Text style={styles.errorText}>{error}</Text>
              <Pressable 
                style={styles.retryButton}
                onPress={() => loadNotifications()}
              >
                <Text style={styles.retryButtonText}>Retry</Text>
              </Pressable>
            </View>
          ) : notifications.length > 0 ? (
            notifications.map((notification) => (
              <NotificationItem key={notification.id} notification={notification} />
            ))
          ) : (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>No notifications yet</Text>
            </View>
          )}
        </ScrollView>
      </Animated.View>
    </View>
  );
});

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  modalContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: '60%',
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: -4,
    },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 8,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#E0E0E0',
    marginTop: 8,
    marginBottom: 4,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '600',
  },
  closeButton: {
    padding: 8,
  },
  content: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
  },
  notification: {
    flexDirection: 'row',
    marginBottom: 16,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    marginRight: 12,
  },
  notificationContent: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  textContainer: {
    flex: 1,
    marginRight: 12,
  },
  username: {
    fontSize: 15,
    fontWeight: '500',
    marginBottom: 2,
  },
  action: {
    fontSize: 14,
    color: '#666',
    marginBottom: 2,
  },
  time: {
    fontSize: 12,
    color: '#999',
  },
  contentImage: {
    width: 44,
    height: 44,
    borderRadius: 4,
  },
  loadingContainer: {
    padding: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
  },
  errorContainer: {
    padding: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorText: {
    fontSize: 16,
    color: '#e74c3c',
    textAlign: 'center',
    marginBottom: 20,
  },
  retryButton: {
    backgroundColor: '#3B82F6',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  retryButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  emptyContainer: {
    padding: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    fontSize: 16,
    color: '#999',
    textAlign: 'center',
  },
});