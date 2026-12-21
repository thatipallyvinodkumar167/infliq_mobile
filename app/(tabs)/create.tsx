import React, { useState, useRef, useCallback, useEffect } from 'react';
import { View, Text, StyleSheet, Pressable, TextInput, ScrollView, Dimensions, StatusBar, Platform, Alert, DeviceEventEmitter, ActivityIndicator } from 'react-native';
import { Image } from 'expo-image';
import { Video, ResizeMode } from '../../components/media/ExpoVideo';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Camera, Image as ImageIcon, X, Filter, Video as VideoIcon, Play, Edit, Clock, Send as SendIcon, Flag, MapPin, Type, Lock } from 'lucide-react-native';
import { BottomSheetModal, BottomSheetModalProvider, BottomSheetBackdrop, BottomSheetBackdropProps, BottomSheetView } from '@gorhom/bottom-sheet';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withTiming, 
  SlideInUp
} from 'react-native-reanimated';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { usePosts } from '../../hooks/usePosts';
import { readPublishedMediaUrl, uploadMultipart, validateMediaFile } from '../../services/mediaUpload';
import { ensureGuestSession } from '../../services/guestSession';
import { useAuth } from '../../hooks/useAuth';
import { useFocusEffect, useRouter } from 'expo-router';
import ImageEditor from '../../components/ImageEditor';

const { width, height } = Dimensions.get('window');

// Helper functions for Fliq processing
const extractHashtags = (text: string): string[] => {
  const hashtags = text.match(/#[\w]+/g);
  return hashtags || [];
};

const extractMentions = (text: string): string[] => {
  const mentions = text.match(/@[\w]+/g);
  return mentions || [];
};

export default function CreateScreen() {
  const [selectedMedia, setSelectedMedia] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadType, setUploadType] = useState<'post' | 'fliq' | 'story' | 'shorts' | 'live' | 'map-feed' | 'fliq-debates' | 'ghostnote'>('post');
  const [isVideo, setIsVideo] = useState(false);
  const [mediaFile, setMediaFile] = useState<{
    fileName: string;
    mimeType: string;
    fileSize?: number;
    durationMs?: number;
  } | null>(null);
  const [caption, setCaption] = useState('');
  const [showChooser, setShowChooser] = useState(true);
  const [showImageEditor, setShowImageEditor] = useState(false);
  const [imageToEdit, setImageToEdit] = useState<string | null>(null);
  
  // Location state for Verified Voice / Map Feed
  const [location, setLocation] = useState<any>(null);
  const [locationName, setLocationName] = useState<string>('');
  const [isLoadingLocation, setIsLoadingLocation] = useState(false);
  const [verifiedVoiceContentType, setVerifiedVoiceContentType] = useState<'text' | 'photo' | 'video' | 'fliq'>('text');
  
  // Hooks
  const { createPost } = usePosts();
  const { user } = useAuth();
  const router = useRouter();
  
  // Animation values
  const fadeAnim = useSharedValue(0);

  // Get user's location for Verified Voice
  const getUserLocation = async () => {
    try {
      setIsLoadingLocation(true);
      
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission needed', 'Please enable location to post in Verified Voice');
        setIsLoadingLocation(false);
        return null;
      }

      const currentLocation = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      const [reverseGeocode] = await Location.reverseGeocodeAsync({
        latitude: currentLocation.coords.latitude,
        longitude: currentLocation.coords.longitude,
      });

      const locationData = {
        latitude: currentLocation.coords.latitude,
        longitude: currentLocation.coords.longitude,
        city: reverseGeocode?.city || 'Unknown',
        state: reverseGeocode?.region || '',
        country: reverseGeocode?.country || '',
        address: `${reverseGeocode?.city || ''}, ${reverseGeocode?.region || ''}, ${reverseGeocode?.country || ''}`.trim(),
      };

      setLocation(locationData);
      setLocationName(locationData.address);
      setIsLoadingLocation(false);
      
      console.log('📍 Location obtained:', locationData);
      return locationData;
    } catch (error) {
      console.error('Error getting location:', error);
      Alert.alert('Location Error', 'Could not get your location. Please try again.');
      setIsLoadingLocation(false);
      return null;
    }
  };

  // Handle media picker
  const handlePickMedia = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission needed', 'Please grant gallery permissions');
        return;
      }
      
      Alert.alert(
        "Select Media",
        "Choose what to upload",
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Photo",
            onPress: async () => {
              try {
                const result = await ImagePicker.launchImageLibraryAsync({
                  mediaTypes: ['images'],
                  allowsEditing: true,
                  quality: 1,
                });
                if (result.canceled || !result.assets?.[0]) return;
                const asset = result.assets[0];
                const problem = validateMediaFile({
                  uri: asset.uri,
                  mediaType: 'image',
                  fileName: asset.fileName || 'photo.jpg',
                  mimeType: asset.mimeType || 'image/jpeg',
                  fileSize: asset.fileSize,
                });
                if (problem) {
                  Alert.alert('Photo not accepted', problem);
                  return;
                }
                setImageToEdit(asset.uri);
                setShowImageEditor(true);
                setIsVideo(false);
              } catch (pickerError) {
                const message = pickerError instanceof Error ? pickerError.message : 'The photo library could not be opened.';
                Alert.alert('Photo library unavailable', message);
              }
            }
          },
          {
            text: "Video",
            onPress: async () => {
              try {
                // The iOS trim editor re-exports the clip. Without it the picker copies the original file.
                const result = await ImagePicker.launchImageLibraryAsync({
                  mediaTypes: ['videos'],
                  allowsEditing: false,
                  videoMaxDuration: 60,
                  quality: 1,
                  videoExportPreset: ImagePicker.VideoExportPreset.Passthrough,
                  preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Current,
                });
                if (result.canceled || !result.assets?.[0]) return;
                const asset = result.assets[0];
                const problem = validateMediaFile({
                  uri: asset.uri,
                  mediaType: 'video',
                  fileName: asset.fileName || 'video.mp4',
                  mimeType: asset.mimeType || 'video/mp4',
                  fileSize: asset.fileSize,
                  durationMs: asset.duration ? asset.duration : undefined,
                });
                if (problem) {
                  Alert.alert('Video not accepted', problem);
                  return;
                }
                setSelectedMedia(asset.uri);
                setIsVideo(true);
                setMediaFile({
                  fileName: asset.fileName || `video-${Date.now()}.mp4`,
                  mimeType: asset.mimeType || 'video/mp4',
                  fileSize: asset.fileSize,
                  durationMs: asset.duration ?? undefined,
                });
                if (uploadType === 'post') setUploadType('shorts');
                const seconds = asset.duration ? Math.round(asset.duration / 1000) : null;
                Alert.alert('Video ready', seconds ? `Preview is showing. Duration ${seconds}s. Tap Share when you want to send it.` : 'Preview is showing. Tap Share when you want to send it.');
              } catch (pickerError) {
                const message = pickerError instanceof Error ? pickerError.message : 'The video library could not be opened.';
                Alert.alert('Video library unavailable', message);
              }
            }
          }
        ]
      );
    } catch (error) {
      console.error('Media picker error:', error);
      Alert.alert('Error', 'Failed to open media picker');
    }
  };

  // Handle camera
  const handleCamera = async () => {
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission needed', 'Please grant camera permissions');
        return;
      }
      
      Alert.alert(
        "Camera",
        "What do you want to capture?",
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Photo",
            onPress: async () => {
              const result = await ImagePicker.launchCameraAsync({
                mediaTypes: ['images'],
                allowsEditing: true, // Enable cropping/editing
                // aspect: [1, 1], // Commented out to allow free aspect ratio
                quality: 1,
              });
              if (!result.canceled && result.assets?.[0]) {
                const capturedUri = result.assets[0].uri;
                // Show image editor for further editing
                setImageToEdit(capturedUri);
                setShowImageEditor(true);
                setIsVideo(false);
                console.log('Photo captured:', capturedUri);
              }
            }
          },
          {
            text: "Video",
            onPress: async () => {
              const result = await ImagePicker.launchCameraAsync({
                mediaTypes: ['videos'],
                allowsEditing: false,
                videoMaxDuration: 60,
                quality: 1,
                videoQuality: ImagePicker.UIImagePickerControllerQualityType.High,
              });
              if (!result.canceled && result.assets?.[0]) {
                setSelectedMedia(result.assets[0].uri);
                setIsVideo(true);
                setMediaFile({
                  fileName: result.assets[0].fileName || `video-${Date.now()}.mp4`,
                  mimeType: result.assets[0].mimeType || 'video/mp4',
                  fileSize: result.assets[0].fileSize,
                  durationMs: result.assets[0].duration ?? undefined,
                });
                if (uploadType === 'post') setUploadType('shorts');
                console.log('Video recorded:', result.assets[0].uri);
                Alert.alert('Video Ready!', 'Video recorded. Tap Share to upload.');
              }
            }
          }
        ]
      );
    } catch (error) {
      console.error('Camera error:', error);
      Alert.alert('Error', 'Failed to open camera');
    }
  };

  // FIXED VIDEO UPLOAD - GUARANTEED TO WORK
  const handleCreatePost = async () => {
    if (isCreating) return;
    // Check if user is verified for locked features
    if ((uploadType === 'map-feed' || uploadType === 'fliq-debates') && !user?.isVerified) {
      Alert.alert(
        '🔒 Verification Required',
        uploadType === 'map-feed' 
          ? 'Verified Voice is only available for Blue Badge users. Get verified to unlock this feature.'
          : 'Debates are only available for Blue Badge users. Get verified to unlock this feature.',
        [{ text: 'OK' }]
      );
      return;
    }
    
    // For Fliqs, only require text content
    if (uploadType === 'fliq') {
      if (!caption.trim()) {
        Alert.alert('❌ Error', 'Please write something for your Fliq');
        return;
      }
    } else if (uploadType === 'map-feed') {
      // Verified Voice: require location and either media OR text
      if (!location) {
        Alert.alert('❌ Error', 'Please select your location first');
        return;
      }
      if (!selectedMedia && !caption.trim()) {
        Alert.alert('❌ Error', 'Please add content (photo, video, or text)');
        return;
      }
    } else {
      // For other types, require media
      if (!selectedMedia) {
        Alert.alert('Choose a file', 'Select a photo or video before sharing.');
        return;
      }
    }

    let author;
    try {
      author = user ?? await ensureGuestSession();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'The upload server did not respond.';
      Alert.alert('Cannot reach the server', message);
      return;
    }

    if (selectedMedia) {
      const problem = validateMediaFile({
        uri: selectedMedia,
        mediaType: isVideo ? 'video' : 'image',
        fileName: mediaFile?.fileName || (isVideo ? `video-${Date.now()}.mp4` : `photo-${Date.now()}.jpg`),
        mimeType: mediaFile?.mimeType || (isVideo ? 'video/mp4' : 'image/jpeg'),
        fileSize: mediaFile?.fileSize,
        durationMs: mediaFile?.durationMs,
      });
      if (problem) {
        Alert.alert('File not accepted', problem);
        return;
      }
    }

    setIsCreating(true);
    console.log('🚀 STARTING UPLOAD:', { 
      selectedMedia, 
      isVideo, 
      uploadType,
      userID: author.id,
      hasLocation: !!location,
      locationName: locationName 
    });
    
    // CRITICAL CHECK: Prevent map-feed posts from going through regular flow
    if (uploadType === 'map-feed') {
      console.log('🛑 MAP-FEED DETECTED - WILL SKIP REGULAR createPost()');
    }
    
    try {
      let postData: any;

      if (uploadType === 'map-feed') {
        // VERIFIED VOICE / MAP FEED POST - REQUIRES LOCATION
        if (!location) {
          Alert.alert('Location Required', 'Please select your location first to post in Verified Voice');
          return;
        }

        const file = selectedMedia ? {
          uri: selectedMedia,
          type: mediaFile?.mimeType || (isVideo ? 'video/mp4' : 'image/jpeg'),
          name: mediaFile?.fileName || (isVideo ? 'video.mp4' : 'image.jpg'),
        } as any : null;

        postData = {
          caption: caption.trim() || '📍 Posted from Verified Voice',
          media: file,
          location: locationName,
          locationCoords: {
            latitude: location.latitude,
            longitude: location.longitude,
            city: location.city,
            state: location.state,
            country: location.country,
          },
          type: 'verified-voice',
          isMapFeed: true,
          contentType: verifiedVoiceContentType,
          taggedUsers: [],
          category: 'verified',
          hashtags: extractHashtags(caption),
          mentions: extractMentions(caption),
          filter: 'original',
          isReel: false,
        };
      } else if (uploadType === 'fliq') {
        // FLIQ POST DATA (Twitter-like)
        postData = {
          caption: caption.trim(),
          type: 'fliq',
          location: 'Infliq App',
          hashtags: extractHashtags(caption),
          mentions: extractMentions(caption),
          media: selectedMedia ? {
            uri: selectedMedia,
            type: mediaFile?.mimeType || (isVideo ? 'video/mp4' : 'image/jpeg'),
            name: mediaFile?.fileName || (isVideo ? 'video.mp4' : 'image.jpg'),
          } : null,
          isFliq: true,
        };
      } else {
        // REGULAR POST DATA
        const file = {
          uri: selectedMedia,
          type: mediaFile?.mimeType || (isVideo ? 'video/mp4' : 'image/jpeg'),
          name: mediaFile?.fileName || (isVideo ? `video-${Date.now()}.mp4` : `photo-${Date.now()}.jpg`),
        } as any;

        postData = {
          caption: caption || (isVideo ? '🎥 Video from Infliq' : '📸 Photo from Infliq'),
          media: file,
          location: 'Infliq App',
          taggedUsers: [],
          category: 'general',
          hashtags: ['#Infliq'],
          filter: 'original',
          isReel: isVideo, // VIDEOS ARE REELS
        };
      }

      console.log('📤 POSTING DATA:', postData);
      console.log('🎯 Upload Type:', uploadType);
      console.log('🐦 Is Fliq:', postData.isFliq);

      if (uploadType === 'fliq') {
        // BYPASS createPost for Fliqs - store directly
        console.log('🐦 FLIQ DETECTED - BYPASSING createPost');
        
        const fliqPost = {
          id: `fliq_user_${author.id}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          user: {
            id: author.id,
            name: author.name,
            username: author.username,
            avatar: author.avatar,
            isVerified: author.isVerified,
          },
          content: {
            text: caption.trim(),
            hashtags: extractHashtags(caption),
            mentions: extractMentions(caption),
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            media: selectedMedia ? [{
              url: selectedMedia,
              type: isVideo ? 'video' : 'image'
            }] : []
          },
          stats: { likes: 0, comments: 0, reposts: 0, views: 0 },
          liked: false,
          reposted: false,
          type: 'fliq',
          isFliq: true,
          createdAt: new Date().toISOString(),
        };

        // Store directly in Fliqs storage
        const existingFliqs = (await AsyncStorage.getItem('local_fliqs')) || '[]';
        const fliqs = JSON.parse(existingFliqs);
        fliqs.unshift(fliqPost);
        await AsyncStorage.setItem('local_fliqs', JSON.stringify(fliqs));

        console.log('💾 FLIQ STORED SEPARATELY - SUCCESS!');
        
        Alert.alert('🎉 FLIQ POSTED!', 'Your Fliq has been posted successfully!');
        
        // Reset form
        setSelectedMedia(null);
        setIsVideo(false);
        setUploadType('post');
        setCaption('');
        
        // Emit Fliq-specific events
        DeviceEventEmitter.emit('infliq-fliqs-updated');
        
        setTimeout(() => {
          setShowChooser(true);
          router.push('/(tabs)/feed');
        }, 1000);
        
        return; // Exit early for Fliqs
      }

      // VERIFIED VOICE / MAP FEED POSTS - Store locally and emit event
      if (uploadType === 'map-feed') {
        console.log('🗣️ VERIFIED VOICE DETECTED - BYPASSING REGULAR FLOW');
        console.log('📍 Location:', location);
        
        const mapFeedPost = {
          id: `verified_voice_${author.id}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          user: {
            id: author.id,
            name: author.name,
            username: author.username,
            avatar: author.avatar,
            isVerified: author.isVerified || true, // Verified voice requires verification
          },
          content: caption.trim() || '📍 Posted from Verified Voice',
          media: selectedMedia ? [{
            url: selectedMedia,
            type: isVideo ? 'video' : 'image'
          }] : [],
          location: {
            name: locationName,
            coordinates: {
              latitude: location.latitude,
              longitude: location.longitude,
            },
            city: location.city,
            state: location.state,
            country: location.country,
          },
          contentType: verifiedVoiceContentType,
          type: 'verified-voice',
          isMapFeed: true,
          stats: { likes: 0, comments: 0, shares: 0, views: 0 },
          liked: false,
          createdAt: new Date().toISOString(),
          hashtags: extractHashtags(caption),
          mentions: extractMentions(caption),
        };

        // Store in local map-feed storage
        const existingMapPosts = (await AsyncStorage.getItem('local_map_feed_posts')) || '[]';
        const parsedMapPosts = JSON.parse(existingMapPosts);
        parsedMapPosts.unshift(mapFeedPost);
        await AsyncStorage.setItem('local_map_feed_posts', JSON.stringify(parsedMapPosts));

        console.log('✅ VERIFIED VOICE POST SAVED:', mapFeedPost);
        console.log('📦 Saved to storage key: local_map_feed_posts');
        console.log('🔄 Emitting event: infliq-map-feed-updated');

        Alert.alert(
          '🗣️ Posted to Verified Voice!', 
          'Your post is now visible on the map feed'
        );
        
        // RESET FORM
        setSelectedMedia(null);
        setIsVideo(false);
        setUploadType('post');
        setCaption('');
        setLocation(null);
        setLocationName('');
        setVerifiedVoiceContentType('text');
        setShowChooser(true);
        
        // Trigger map feed refresh ONLY (not regular posts)
        DeviceEventEmitter.emit('infliq-map-feed-updated');
        
        setIsCreating(false);
        console.log('✅ RETURNING EARLY - SKIPPING createPost() call');
        console.log('✅ Post will NOT appear in Feed or Shorts');
        return;
      }

      // SAFETY CHECK: Ensure map-feed posts never reach here
      if (postData.isMapFeed || postData.type === 'verified-voice') {
        console.error('❌ CRITICAL ERROR: Map-feed post reached regular flow!');
        setIsCreating(false);
        return; // Emergency exit
      }

      let result: { success: boolean; post?: any; error?: string };
      setUploadProgress(0);
      if (uploadType === 'story') {
        try {
          const story = await uploadMultipart<any>({
            path: '/stories/create',
            file: postData.media,
            fields: { caption: caption || '' },
            onProgress: setUploadProgress,
          });
          result = { success: true, post: story };
        } catch (error: any) {
          result = { success: false, error: error?.message || 'Story upload failed' };
        }
      } else {
        result = await createPost({ ...postData, onProgress: setUploadProgress });
      }

      const mediaUrl = result.success ? readPublishedMediaUrl(result.post) : null;
      console.log('📥 UPLOAD RESULT:', {
        success: result.success,
        id: result.post?.id,
        mediaUrl,
        error: result.error,
      });

      if (result.success && result.post?.id && mediaUrl) {
        console.log('✅ SUCCESS! POST:', result.post);
        
        // CRITICAL FIX: Also save to local storage so feed/shorts can see it
        if (uploadType === 'story') {
          const ownStory = {
            id: String(result.post.id),
            name: 'Your story',
            avatar: author.avatar || '',
            verified: !!author.isVerified,
            image: isVideo ? (author.avatar || '') : mediaUrl,
            videoUrl: isVideo ? mediaUrl : undefined,
            timestamp: 'now',
            yours: true,
          };
          await AsyncStorage.setItem('published_own_story', JSON.stringify(ownStory));
          DeviceEventEmitter.emit('infliq-stories-updated');
          Alert.alert('Story published', 'Your story is live for the next 24 hours.');
          setSelectedMedia(null);
          setMediaFile(null);
          setIsVideo(false);
          setUploadType('post');
          setCaption('');
          setShowChooser(true);
          router.push('/(tabs)/feed');
          return;
        }

        try {
          const localPost = {
            id: result.post.id,
            user: {
              id: author.id,
              name: author.name,
              username: author.username,
              avatar: author.avatar || '',
              isVerified: author.isVerified,
            },
            content: {
              media: [{
                url: mediaUrl,
                type: isVideo ? 'video' : 'image'
              }],
              caption: caption || (isVideo ? '🎥 Video from Infliq' : '📸 Photo from Infliq'),
            },
            stats: { likes: 0, comments: 0, shares: 0 },
            type: 'post',
            isReel: isVideo,
            isFliq: false,
            createdAt: new Date().toISOString(),
          };
          
          // Store in local_posts for feed and shorts
          const existingPosts = (await AsyncStorage.getItem('local_posts')) || '[]';
          const posts = JSON.parse(existingPosts);
          posts.unshift(localPost);
          await AsyncStorage.setItem('local_posts', JSON.stringify(posts));
          const storedMedia = Array.isArray(result.post.media) ? result.post.media[0] : result.post.media;
          const feedPost = {
            id: String(result.post.id),
            name: author.name,
            username: author.username,
            avatar: author.avatar || '',
            verified: !!author.isVerified,
            image: isVideo ? undefined : mediaUrl,
            videoUrl: isVideo ? mediaUrl : undefined,
            aspect: '1:1' as const,
            ratio: storedMedia?.width && storedMedia?.height ? storedMedia.width / storedMedia.height : undefined,
            hasAudio: typeof storedMedia?.hasAudio === 'boolean' ? storedMedia.hasAudio : undefined,
            caption: caption || (isVideo ? 'Video from Infliq' : 'Photo from Infliq'),
            hashtags: extractHashtags(caption),
            likes: 0,
            comments: [],
            timestamp: 'Just now',
          };
          const existingPublished = (await AsyncStorage.getItem('published_posts')) || '[]';
          const published = JSON.parse(existingPublished);
          const nextPublished = [feedPost, ...(Array.isArray(published) ? published : []).filter((item: { id?: string }) => item?.id !== feedPost.id)];
          await AsyncStorage.setItem('published_posts', JSON.stringify(nextPublished.slice(0, 30)));
          console.log('💾 POST SAVED TO LOCAL STORAGE (API SUCCESS):', {
            postId: localPost.id,
            isVideo: isVideo,
            isReel: localPost.isReel,
            totalPosts: posts.length
          });
        } catch (storageError) {
          console.error('⚠️ Failed to save to local storage (non-critical):', storageError);
        }
        
        Alert.alert(
          'Posted',
          isVideo ? 'The video was stored by the server.' : 'The photo was stored by the server.'
        );
        
        // RESET FORM
        setSelectedMedia(null);
        setMediaFile(null);
        setIsVideo(false);
        setUploadType('post');
        setCaption('');
        setShowChooser(true);
        
        // Trigger refresh events for all screens
        DeviceEventEmitter.emit('infliq-posts-updated');
        DeviceEventEmitter.emit('infliq-reels-updated');
        DeviceEventEmitter.emit('newPostCreated');
        if (isVideo) DeviceEventEmitter.emit('videoUploaded');

        setTimeout(() => {
          DeviceEventEmitter.emit('infliq-posts-updated');
          DeviceEventEmitter.emit('infliq-reels-updated');
          DeviceEventEmitter.emit('newPostCreated');
          if (isVideo) DeviceEventEmitter.emit('videoUploaded');
        }, 1000);
        
        // Navigate to see result
        setTimeout(() => {
          router.push(isVideo ? '/(tabs)/shorts' : '/(tabs)/feed');
        }, 1500);
        
              } else {
          console.error('Upload was not published', result.error || 'missing media URL');
          const reason = !result.success
            ? (result.error || 'The server rejected this file.')
            : 'The server did not return a stored media URL.';
          Alert.alert('Upload failed', `${reason} Nothing was published. Your selection is still here — tap Share to retry.`);
        }
      
    } catch (error: any) {
      console.error('💥 COMPLETE UPLOAD ERROR:', error);
      Alert.alert('Upload failed', `${error?.message || 'The upload did not finish.'} Your selection is still here — tap Share to retry.`);
    } finally {
      setIsCreating(false);
      setUploadProgress(null);
    }
  };

  useEffect(() => {
    fadeAnim.value = withTiming(1, { duration: 300 });
  }, []);

  // Always show the chooser when this screen regains focus
  useFocusEffect(
    useCallback(() => {
      setShowChooser(true);
      // Optional: reset lightweight editor state
      setSelectedMedia(null);
      setMediaFile(null);
      setIsVideo(false);
      setCaption('');
      setUploadType('post');
      return () => {};
    }, [])
  );

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaView style={styles.container} edges={['top']}>
        <StatusBar barStyle="dark-content" />
        
        {/* Header */}
        <View style={styles.header}>
          <Pressable style={styles.closeButton} onPress={() => { 
            setShowChooser(true);
            router.push('/(tabs)/feed');
          }}>
            <X size={24} color="#000" />
          </Pressable>
          <Text style={styles.headerTitle}>
            New Post
          </Text>
          {(
            <Pressable 
              style={[styles.shareButton, (
                (uploadType === 'fliq' && !caption.trim()) || 
                (uploadType === 'map-feed' && !location) || 
                (uploadType === 'map-feed' && !selectedMedia && !caption.trim()) ||
                (uploadType !== 'fliq' && uploadType !== 'map-feed' && !selectedMedia) || 
                isCreating
              ) && styles.shareButtonDisabled]}
              onPress={handleCreatePost}
              disabled={(
                (uploadType === 'fliq' && !caption.trim()) || 
                (uploadType === 'map-feed' && !location) || 
                (uploadType === 'map-feed' && !selectedMedia && !caption.trim()) ||
                (uploadType !== 'fliq' && uploadType !== 'map-feed' && !selectedMedia) || 
                isCreating
              )}
            >
              {isCreating ? (
                <Text style={styles.shareButtonText}>
                  {uploadProgress == null ? '…' : `${Math.round(uploadProgress * 100)}%`}
                </Text>
              ) : (
                <Text style={styles.shareButtonText}>Share</Text>
              )}
            </Pressable>
          )}
        </View>

        {/* Chooser UI (matches provided design) */}
        {showChooser ? (
          <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.chooserContainer} showsVerticalScrollIndicator={false}>
            <View style={styles.actionsList}>
              <Pressable style={styles.actionRow} onPress={() => { setUploadType('post'); setShowChooser(false); }}>
                <ImageIcon size={22} color="#111" />
                <Text style={styles.actionText}>Create a post</Text>
              </Pressable>

              <Pressable style={styles.actionRow} onPress={() => { setUploadType('shorts'); setShowChooser(false); }}>
                <VideoIcon size={22} color="#111" />
                <Text style={styles.actionText}>Create a short</Text>
              </Pressable>

              <Pressable style={styles.actionRow} onPress={() => { setUploadType('story'); setShowChooser(false); }}>
                <Camera size={22} color="#111" />
                <Text style={styles.actionText}>Create a story</Text>
              </Pressable>

              <Pressable style={styles.actionRow} onPress={() => { setUploadType('live'); setShowChooser(false); }}>
                <Play size={22} color="#111" />
                <Text style={styles.actionText}>Go live</Text>
              </Pressable>

              <Pressable 
                style={[styles.actionRow, !user?.isVerified && styles.actionRowLocked]} 
                onPress={() => {
                  if (!user?.isVerified) {
                    Alert.alert(
                      '🔒 Locked Feature',
                      'Verified Voice is only available for Blue Badge users. Get verified to unlock this feature and share location-based content with the verified community.',
                      [{ text: 'OK' }]
                    );
                    return;
                  }
                  setUploadType('map-feed'); 
                  setShowChooser(false);
                }}
              >
                <View style={styles.actionRowContent}>
                  <Filter size={22} color={user?.isVerified ? "#111" : "#999"} />
                  <Text style={[styles.actionText, !user?.isVerified && styles.actionTextLocked]}>Verified voice</Text>
                </View>
                {!user?.isVerified && (
                  <Lock size={16} color="#999" />
                )}
              </Pressable>

            </View>
          </ScrollView>
        ) : (
        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          {uploadType === 'map-feed' ? (
            /* Verified Voice / Map Feed Interface */
            <View style={styles.mapFeedContainer}>
              <View style={styles.mapFeedHeader}>
                <Text style={styles.mapFeedTitle}>🗣️ Verified Voice</Text>
                <Text style={styles.mapFeedSubtitle}>Share location-based content with verified community</Text>
              </View>
              
              {/* Step 1: Select Location */}
              <View style={styles.verifiedVoiceSection}>
                <Text style={styles.verifiedVoiceSectionTitle}>Step 1: Select Your Location</Text>
                <Pressable 
                  style={[styles.locationButton, location && styles.locationButtonActive]}
                  onPress={getUserLocation}
                  disabled={isLoadingLocation}
                >
                  {isLoadingLocation ? (
                    <ActivityIndicator color="#fff" size="small" />
                  ) : (
                    <>
                      <MapPin size={20} color="#fff" />
                      <Text style={styles.locationButtonText}>
                        {location ? '✓ Location Selected' : 'Get My Location'}
                      </Text>
                    </>
                  )}
                </Pressable>
                {location && (
                  <View style={styles.locationDisplayCard}>
                    <MapPin size={16} color="#10B981" />
                    <Text style={styles.locationDisplayText}>{locationName}</Text>
                  </View>
                )}
              </View>

              {/* Step 2: Choose Content Type */}
              <View style={styles.verifiedVoiceSection}>
                <Text style={styles.verifiedVoiceSectionTitle}>Step 2: Choose Content Type</Text>
                <View style={styles.contentTypeGrid}>
                  <Pressable 
                    style={[styles.contentTypeButton, verifiedVoiceContentType === 'text' && styles.contentTypeButtonActive]}
                    onPress={() => setVerifiedVoiceContentType('text')}
                  >
                    <Type size={20} color={verifiedVoiceContentType === 'text' ? '#fff' : '#111'} />
                    <Text style={[styles.contentTypeButtonText, verifiedVoiceContentType === 'text' && styles.contentTypeButtonTextActive]}>Text</Text>
                  </Pressable>

                  <Pressable 
                    style={[styles.contentTypeButton, verifiedVoiceContentType === 'photo' && styles.contentTypeButtonActive]}
                    onPress={() => setVerifiedVoiceContentType('photo')}
                  >
                    <ImageIcon size={20} color={verifiedVoiceContentType === 'photo' ? '#fff' : '#111'} />
                    <Text style={[styles.contentTypeButtonText, verifiedVoiceContentType === 'photo' && styles.contentTypeButtonTextActive]}>Photo</Text>
                  </Pressable>

                  <Pressable 
                    style={[styles.contentTypeButton, verifiedVoiceContentType === 'video' && styles.contentTypeButtonActive]}
                    onPress={() => setVerifiedVoiceContentType('video')}
                  >
                    <VideoIcon size={20} color={verifiedVoiceContentType === 'video' ? '#fff' : '#111'} />
                    <Text style={[styles.contentTypeButtonText, verifiedVoiceContentType === 'video' && styles.contentTypeButtonTextActive]}>Video</Text>
                  </Pressable>

                  <Pressable 
                    style={[styles.contentTypeButton, verifiedVoiceContentType === 'fliq' && styles.contentTypeButtonActive]}
                    onPress={() => setVerifiedVoiceContentType('fliq')}
                  >
                    <Edit size={20} color={verifiedVoiceContentType === 'fliq' ? '#fff' : '#111'} />
                    <Text style={[styles.contentTypeButtonText, verifiedVoiceContentType === 'fliq' && styles.contentTypeButtonTextActive]}>Fliq</Text>
                  </Pressable>
                </View>
              </View>

              {/* Step 3: Add Media (if photo/video selected) */}
              {(verifiedVoiceContentType === 'photo' || verifiedVoiceContentType === 'video') && (
                <View style={styles.verifiedVoiceSection}>
                  <Text style={styles.verifiedVoiceSectionTitle}>Step 3: Add {verifiedVoiceContentType === 'photo' ? 'Photo' : 'Video'}</Text>
                  <View style={styles.mapFeedMediaButtons}>
                    <Pressable style={styles.mapFeedMediaButton} onPress={handlePickMedia}>
                      <ImageIcon size={20} color="#fff" />
                      <Text style={styles.mapFeedMediaButtonText}>Gallery</Text>
                    </Pressable>
                    <Pressable style={styles.mapFeedMediaButton} onPress={handleCamera}>
                      <Camera size={20} color="#fff" />
                      <Text style={styles.mapFeedMediaButtonText}>Camera</Text>
                    </Pressable>
                  </View>
                </View>
              )}
              
              {/* Caption */}
              <View style={styles.mapFeedCaptionSection}>
                <Text style={styles.mapFeedCaptionTitle}>Your Message</Text>
                <TextInput
                  style={styles.mapFeedCaptionInput}
                  placeholder="Share what's happening at your location..."
                  placeholderTextColor="#999"
                  value={caption}
                  onChangeText={setCaption}
                  multiline
                  maxLength={500}
                  textAlignVertical="top"
                />
                <Text style={styles.mapFeedCharacterCount}>{caption.length}/500</Text>
              </View>
              
              {selectedMedia && (
                <View style={styles.mapFeedMediaPreview}>
                  {isVideo ? (
                    <Video
                      source={{ uri: selectedMedia }}
                      style={styles.mapFeedVideoPreview}
                      resizeMode={ResizeMode.COVER}
                      shouldPlay={false}
                      isLooping={false}
                      isMuted={true}
                    />
                  ) : (
                    <Image 
                      source={{ uri: selectedMedia }}
                      style={styles.mapFeedImagePreview}
                      contentFit="cover"
                    />
                  )}
                  <Pressable 
                    style={styles.mapFeedRemoveMediaButton}
                    onPress={() => {
                      setSelectedMedia(null);
                      setIsVideo(false);
                    }}
                  >
                    <X size={16} color="#fff" />
                  </Pressable>
                </View>
              )}
            </View>
          ) : uploadType === 'fliq-debates' ? (
            /* Fliq Debates Interface */
            <View style={styles.debatesContainer}>
              <View style={styles.debatesHeader}>
                <Text style={styles.debatesTitle}>⚖️ Start a Debate</Text>
                <Text style={styles.debatesSubtitle}>Engage in meaningful discussions with verified users</Text>
              </View>
              
              <View style={styles.debatesContent}>
                <Text style={styles.debatesDescription}>
                  Join or start debates on trending topics. Only verified users can participate to ensure 
                  quality discussions and meaningful exchanges of ideas.
                </Text>
                
                <View style={styles.debatesFeatures}>
                  <Text style={styles.debatesFeatureTitle}>🎯 Debate Features:</Text>
                  <Text style={styles.debatesFeature}>• Verified user participation</Text>
                  <Text style={styles.debatesFeature}>• Structured debate format</Text>
                  <Text style={styles.debatesFeature}>• Topic-based discussions</Text>
                  <Text style={styles.debatesFeature}>• Quality content moderation</Text>
                </View>
              </View>
              
              {/* Debate Topic Selection */}
              <View style={styles.debatesTopicSection}>
                <Text style={styles.debatesTopicTitle}>Choose Debate Topic</Text>
                <View style={styles.debatesTopicGrid}>
                  <Pressable style={styles.debatesTopicOption}>
                    <Text style={styles.debatesTopicText}>Technology</Text>
                  </Pressable>
                  <Pressable style={styles.debatesTopicOption}>
                    <Text style={styles.debatesTopicText}>Politics</Text>
                  </Pressable>
                  <Pressable style={styles.debatesTopicOption}>
                    <Text style={styles.debatesTopicText}>Environment</Text>
                  </Pressable>
                  <Pressable style={styles.debatesTopicOption}>
                    <Text style={styles.debatesTopicText}>Society</Text>
                  </Pressable>
                </View>
              </View>
              
              {/* Debate Position */}
              <View style={styles.debatesPositionSection}>
                <Text style={styles.debatesPositionTitle}>Your Position</Text>
                <View style={styles.debatesPositionOptions}>
                  <Pressable style={styles.debatesPositionOption}>
                    <Text style={styles.debatesPositionText}>For</Text>
                  </Pressable>
                  <Pressable style={styles.debatesPositionOption}>
                    <Text style={styles.debatesPositionText}>Against</Text>
                  </Pressable>
                  <Pressable style={styles.debatesPositionOption}>
                    <Text style={styles.debatesPositionText}>Neutral</Text>
                  </Pressable>
                </View>
              </View>
              
              {/* Debate Argument */}
              <View style={styles.debatesArgumentSection}>
                <Text style={styles.debatesArgumentTitle}>Your Argument</Text>
                <TextInput
                  style={styles.debatesArgumentInput}
                  placeholder="Present your case with facts and reasoning..."
                  placeholderTextColor="#999"
                  value={caption}
                  onChangeText={setCaption}
                  multiline
                  maxLength={1000}
                  textAlignVertical="top"
                />
                <Text style={styles.debatesCharacterCount}>{caption.length}/1000</Text>
              </View>
            </View>
          ) : uploadType === 'fliq' ? (
            /* Fliq (Twitter-like) Interface */
            <View style={styles.fliqContainer}>
              <View style={styles.fliqUserInfo}>
                <Image 
                  source={{ uri: user?.avatar || '' }}
                  style={styles.fliqAvatar}
                  contentFit="cover"
                />
                <View style={styles.fliqUserDetails}>
                  <Text style={styles.fliqUserName}>{user?.name || 'You'}</Text>
                  <Text style={styles.fliqUserUsername}>@{user?.username || 'username'}</Text>
                </View>
              </View>
              
              <TextInput
                style={styles.fliqTextInput}
                placeholder="What's happening?"
                placeholderTextColor="#999"
                value={caption}
                onChangeText={(text) => {
                  setCaption(text);
                  // Real-time hashtag and mention detection
                  const hashtags = extractHashtags(text);
                  const mentions = extractMentions(text);
                  console.log('🏷️ Hashtags:', hashtags);
                  console.log('👥 Mentions:', mentions);
                }}
                multiline
                maxLength={280}
                textAlignVertical="top"
                autoCapitalize="sentences"
                autoCorrect={true}
              />
              
              <View style={styles.fliqFooter}>
                <View style={styles.fliqOptions}>
                  <Pressable style={styles.fliqOption} onPress={handlePickMedia}>
                    <ImageIcon size={20} color="#1DA1F2" />
                  </Pressable>
                  <Pressable style={styles.fliqOption} onPress={handleCamera}>
                    <Camera size={20} color="#1DA1F2" />
                  </Pressable>
                </View>
                <Text style={[
                  styles.fliqCharacterCount, 
                  caption.length > 250 && { color: '#FF6B6B' },
                  caption.length > 270 && { color: '#FF0000', fontWeight: '700' }
                ]}>
                  {caption.length}/280
                </Text>
              </View>
              
              {selectedMedia && (
                <View style={styles.fliqMediaPreview}>
                  {isVideo ? (
                    <Video
                      source={{ uri: selectedMedia }}
                      style={styles.fliqVideoPreview}
                      resizeMode={ResizeMode.COVER}
                      shouldPlay={false}
                      isLooping={false}
                      isMuted={true}
                    />
                  ) : (
                    <Image 
                      source={{ uri: selectedMedia }}
                      style={styles.fliqImagePreview}
                      contentFit="cover"
                    />
                  )}
                  <View style={styles.fliqMediaActions}>
                    {!isVideo && (
                      <Pressable 
                        style={styles.fliqEditButton}
                        onPress={() => {
                          setImageToEdit(selectedMedia);
                          setShowImageEditor(true);
                        }}
                      >
                        <Edit size={16} color="#fff" />
                      </Pressable>
                    )}
                    <Pressable 
                      style={styles.removeMediaButton}
                      onPress={() => {
                        setSelectedMedia(null);
                        setIsVideo(false);
                      }}
                    >
                      <X size={16} color="#fff" />
                    </Pressable>
                  </View>
                </View>
              )}
            </View>
          ) : (
            /* Regular Post/Story/Shorts Interface */
            <>
              {/* Media Preview */}
              {selectedMedia ? (
                <View style={styles.mediaContainer}>
                  {isVideo ? (
                    <View style={styles.videoContainer}>
                      <Video
                        source={{ uri: selectedMedia }}
                        style={styles.videoPreview}
                        resizeMode={ResizeMode.COVER}
                        shouldPlay={false}
                        isLooping={false}
                        isMuted={true}
                      />
                      <View style={styles.videoOverlay}>
                        <Play size={48} color="#fff" />
                        <Text style={styles.videoLabel}>Video Ready</Text>
                      </View>
                    </View>
                  ) : (
                    <Image 
                      source={{ uri: selectedMedia }}
                      style={styles.imagePreview}
                      contentFit="cover"
                    />
                  )}
                  
                  <View style={styles.mediaActions}>
                    {!isVideo && (
                      <Pressable 
                        style={styles.mediaAction} 
                        onPress={() => {
                          setImageToEdit(selectedMedia);
                          setShowImageEditor(true);
                        }}
                      >
                        <Edit size={20} color="#fff" />
                      </Pressable>
                    )}
                    <Pressable style={styles.mediaAction} onPress={handleCamera}>
                      <Camera size={20} color="#fff" />
                    </Pressable>
                    <Pressable style={styles.mediaAction} onPress={handlePickMedia}>
                      <ImageIcon size={20} color="#fff" />
                    </Pressable>
                  </View>
                </View>
              ) : (
                <View style={styles.emptyState}>
                  <View style={styles.emptyIcon}>
                    <Camera size={64} color="#ccc" />
                  </View>
                  <Text style={styles.emptyTitle}>Select Media</Text>
                  <Text style={styles.emptySubtitle}>Choose a photo or video to share</Text>
                  
                  <View style={styles.mediaButtons}>
                    <Pressable style={styles.mediaButton} onPress={handleCamera}>
                      <Camera size={24} color="#fff" />
                      <Text style={styles.mediaButtonText}>Camera</Text>
                    </Pressable>
                    <Pressable style={styles.mediaButton} onPress={handlePickMedia}>
                      <ImageIcon size={24} color="#fff" />
                      <Text style={styles.mediaButtonText}>Gallery</Text>
                    </Pressable>
                  </View>
                </View>
              )}

              {/* Caption */}
              {selectedMedia && (
                <View style={styles.captionContainer}>
                  <Text style={styles.captionLabel}>Caption (optional)</Text>
                  <TextInput
                    style={styles.captionInput}
                    placeholder="Write a caption..."
                    value={caption}
                    onChangeText={setCaption}
                    multiline
                    maxLength={500}
                  />
                  <Text style={styles.characterCount}>{caption.length}/500</Text>
                </View>
              )}
            </>
          )}
        </ScrollView>
        )}

        {/* Image Editor Modal */}
        <ImageEditor
          visible={showImageEditor}
          imageUri={imageToEdit || ''}
          onSave={(editedUri) => {
            setSelectedMedia(editedUri);
            setIsVideo(false);
            setMediaFile({
              fileName: `photo-${Date.now()}.jpg`,
              mimeType: 'image/jpeg',
            });
            setShowImageEditor(false);
            setImageToEdit(null);
          }}
          onCancel={() => {
            setShowImageEditor(false);
            setImageToEdit(null);
          }}
        />
      </SafeAreaView>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  closeButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#000',
  },
  shareButton: {
    backgroundColor: '#0095f6',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  shareButtonDisabled: {
    backgroundColor: '#ccc',
  },
  shareButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  // Chooser styles
  chooserContainer: {
    paddingHorizontal: 16,
    paddingBottom: 24,
  },
  debatesProgramCard: {
    backgroundColor: '#f6f7f9',
    borderRadius: 16,
    padding: 16,
    marginVertical: 12,
    borderWidth: 1,
    borderColor: '#eee',
  },
  debatesProgramTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: '#111',
    marginBottom: 16,
    letterSpacing: 0.2,
  },
  debateTeaser: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#eee',
    flexDirection: 'row',
    alignItems: 'center',
  },
  debateTeaserIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#f2f3f5',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  debateTeaserTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111',
    lineHeight: 24,
  },
  debateTeaserMeta: {
    marginTop: 8,
    color: '#6b7280',
  },
  newPostButton: {
    alignSelf: 'center',
    marginTop: 16,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  newPostButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111',
  },
  actionsList: {
    marginTop: 16,
    backgroundColor: '#fff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#eee',
    paddingVertical: 4,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  actionRowContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    flex: 1,
  },
  actionRowLocked: {
    opacity: 0.6,
    backgroundColor: '#f9fafb',
  },
  actionText: {
    fontSize: 18,
    color: '#111',
  },
  actionTextLocked: {
    color: '#999',
  },
  uploadTypeContainer: {
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
    backgroundColor: '#fafafa',
  },
  uploadTypeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  uploadTypeOption: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderRadius: 12,
    backgroundColor: 'white',
    alignItems: 'center',
    flexDirection: 'column',
    justifyContent: 'center',
    gap: 6,
    marginHorizontal: 4,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 1,
  },
  uploadTypeOptionActive: {
    backgroundColor: '#3B82F6',
    borderColor: '#3B82F6',
    shadowColor: '#3B82F6',
    shadowOpacity: 0.3,
    elevation: 3,
  },
  uploadTypeText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#6B7280',
    textAlign: 'center',
  },
  uploadTypeActive: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  uploadTypeOptionLocked: {
    opacity: 0.6,
    backgroundColor: '#f5f5f5',
    borderColor: '#d1d5db',
  },
  uploadTypeTextLocked: {
    color: '#9CA3AF',
  },
  lockIcon: {
    fontSize: 10,
    marginTop: 2,
  },
  uploadTypeOptionPlaceholder: {
    flex: 1,
    marginHorizontal: 4,
  },
  content: {
    flex: 1,
  },
  mediaContainer: {
    margin: 16,
    borderRadius: 16,
    overflow: 'hidden',
    position: 'relative',
  },
  videoContainer: {
    position: 'relative',
  },
  videoPreview: {
    width: '100%',
    height: 300,
  },
  imagePreview: {
    width: '100%',
    height: 300,
  },
  videoOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.3)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  videoLabel: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    marginTop: 8,
  },
  mediaActions: {
    position: 'absolute',
    top: 16,
    right: 16,
    flexDirection: 'row',
    gap: 8,
  },
  mediaAction: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 80,
    paddingHorizontal: 32,
  },
  emptyIcon: {
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 2,
    borderColor: '#e0e0e0',
    borderStyle: 'dashed',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  emptyTitle: {
    fontSize: 24,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    marginBottom: 32,
  },
  mediaButtons: {
    flexDirection: 'row',
    gap: 16,
  },
  mediaButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0095f6',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 24,
    gap: 8,
  },
  mediaButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  captionContainer: {
    margin: 16,
    padding: 16,
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
  },
  captionLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  captionInput: {
    fontSize: 16,
    color: '#000',
    minHeight: 80,
    textAlignVertical: 'top',
    marginBottom: 8,
  },
  characterCount: {
    fontSize: 12,
    color: '#666',
    textAlign: 'right',
  },
  // Fliq styles
  fliqContainer: {
    padding: 16,
    minHeight: 400,
  },
  fliqUserInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  fliqAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    marginRight: 12,
  },
  fliqUserDetails: {
    flex: 1,
  },
  fliqUserName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#000',
    marginBottom: 2,
  },
  fliqUserUsername: {
    fontSize: 14,
    color: '#666',
  },
  fliqTextInput: {
    fontSize: 18,
    color: '#000',
    minHeight: 120,
    textAlignVertical: 'top',
    marginBottom: 16,
    lineHeight: 24,
  },
  fliqFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  fliqOptions: {
    flexDirection: 'row',
    gap: 16,
  },
  fliqOption: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#f0f8ff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  fliqCharacterCount: {
    fontSize: 14,
    color: '#1DA1F2',
    fontWeight: '500',
  },
  fliqMediaPreview: {
    position: 'relative',
    borderRadius: 12,
    overflow: 'hidden',
    marginTop: 8,
  },
  fliqImagePreview: {
    width: '100%',
    height: 200,
    backgroundColor: '#f5f5f5',
  },
  fliqVideoPreview: {
    width: '100%',
    height: 200,
  },
  removeMediaButton: {
    backgroundColor: 'rgba(0,0,0,0.6)',
    borderRadius: 16,
    width: 32,
    height: 32,
    justifyContent: 'center',
    alignItems: 'center',
  },
  fliqMediaActions: {
    position: 'absolute',
    top: 8,
    right: 8,
    flexDirection: 'row',
    gap: 8,
  },
  fliqEditButton: {
    backgroundColor: 'rgba(0,0,0,0.6)',
    borderRadius: 16,
    width: 32,
    height: 32,
    justifyContent: 'center',
    alignItems: 'center',
  },
  // Map Feed Styles
  mapFeedContainer: {
    padding: 16,
    minHeight: 500,
  },
  mapFeedHeader: {
    marginBottom: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  mapFeedTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#10B981',
    marginBottom: 4,
  },
  mapFeedSubtitle: {
    fontSize: 14,
    color: '#666',
  },
  mapFeedContent: {
    marginBottom: 20,
  },
  mapFeedDescription: {
    fontSize: 16,
    color: '#333',
    lineHeight: 22,
    marginBottom: 16,
  },
  mapFeedFeatures: {
    backgroundColor: '#f8f9fa',
    padding: 16,
    borderRadius: 12,
  },
  mapFeedFeatureTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  mapFeedFeature: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  mapFeedMediaSection: {
    marginBottom: 20,
  },
  mapFeedMediaTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 12,
  },
  mapFeedMediaButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  mapFeedMediaButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#10B981',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    gap: 8,
  },
  mapFeedMediaButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  mapFeedCaptionSection: {
    marginBottom: 20,
  },
  mapFeedCaptionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  mapFeedCaptionInput: {
    fontSize: 16,
    color: '#000',
    minHeight: 100,
    textAlignVertical: 'top',
    backgroundColor: '#f8f9fa',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  mapFeedCharacterCount: {
    fontSize: 12,
    color: '#666',
    textAlign: 'right',
    marginTop: 4,
  },
  mapFeedMediaPreview: {
    position: 'relative',
    borderRadius: 12,
    overflow: 'hidden',
    marginTop: 8,
  },
  mapFeedImagePreview: {
    width: '100%',
    height: 200,
    backgroundColor: '#f5f5f5',
  },
  mapFeedVideoPreview: {
    width: '100%',
    height: 200,
  },
  mapFeedRemoveMediaButton: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(0,0,0,0.6)',
    borderRadius: 16,
    width: 32,
    height: 32,
    justifyContent: 'center',
    alignItems: 'center',
  },
  // Debates Styles
  debatesContainer: {
    padding: 16,
    minHeight: 600,
  },
  debatesHeader: {
    marginBottom: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  debatesTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#8B5CF6',
    marginBottom: 4,
  },
  debatesSubtitle: {
    fontSize: 14,
    color: '#666',
  },
  debatesContent: {
    marginBottom: 20,
  },
  debatesDescription: {
    fontSize: 16,
    color: '#333',
    lineHeight: 22,
    marginBottom: 16,
  },
  debatesFeatures: {
    backgroundColor: '#f8f9fa',
    padding: 16,
    borderRadius: 12,
  },
  debatesFeatureTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  debatesFeature: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  debatesTopicSection: {
    marginBottom: 20,
  },
  debatesTopicTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 12,
  },
  debatesTopicGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  debatesTopicOption: {
    backgroundColor: '#f0f0f0',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  debatesTopicText: {
    fontSize: 14,
    color: '#333',
    fontWeight: '500',
  },
  debatesPositionSection: {
    marginBottom: 20,
  },
  debatesPositionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 12,
  },
  debatesPositionOptions: {
    flexDirection: 'row',
    gap: 12,
  },
  debatesPositionOption: {
    flex: 1,
    backgroundColor: '#f0f0f0',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  debatesPositionText: {
    fontSize: 14,
    color: '#333',
    fontWeight: '600',
  },
  debatesArgumentSection: {
    marginBottom: 20,
  },
  debatesArgumentTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  debatesArgumentInput: {
    fontSize: 16,
    color: '#000',
    minHeight: 120,
    textAlignVertical: 'top',
    backgroundColor: '#f8f9fa',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  debatesCharacterCount: {
    fontSize: 12,
    color: '#666',
    textAlign: 'right',
    marginTop: 4,
  },
  // Verified Voice / Map Feed Styles
  verifiedVoiceSection: {
    marginBottom: 20,
    backgroundColor: '#f8f9fa',
    padding: 16,
    borderRadius: 12,
  },
  verifiedVoiceSectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 12,
  },
  locationButton: {
    backgroundColor: '#3B82F6',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 14,
    borderRadius: 10,
    gap: 8,
  },
  locationButtonActive: {
    backgroundColor: '#10B981',
  },
  locationButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  locationDisplayCard: {
    marginTop: 12,
    backgroundColor: '#fff',
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
    gap: 8,
    borderWidth: 1,
    borderColor: '#10B981',
  },
  locationDisplayText: {
    fontSize: 14,
    color: '#333',
    flex: 1,
  },
  contentTypeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  contentTypeButton: {
    flex: 1,
    minWidth: '48%',
    backgroundColor: '#fff',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    borderRadius: 10,
    gap: 8,
    borderWidth: 2,
    borderColor: '#e9ecef',
  },
  contentTypeButtonActive: {
    backgroundColor: '#3B82F6',
    borderColor: '#3B82F6',
  },
  contentTypeButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#111',
  },
  contentTypeButtonTextActive: {
    color: '#fff',
  },
});