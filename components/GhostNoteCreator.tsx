import React, { useState, useRef, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  TextInput,
  ScrollView,
  Alert,
  Modal,
  ActivityIndicator,
  Dimensions,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { X, MapPin, Ghost, AlertCircle } from 'lucide-react-native';
import MapView, { Marker, Region } from 'react-native-maps';
import { LinearGradient } from 'expo-linear-gradient';
import * as Location from 'expo-location';
import { ghostNoteAPI } from '../services/api';

const { width, height } = Dimensions.get('window');

// Anonymous identity pool
const ANONYMOUS_IDENTITIES = [
  'Hidden Pearl',
  'Silent Shadow',
  'Ghost Lantern',
  'Misty Leaf',
  'Phantom Wave',
  'Quiet Sparrow',
  'Midnight Echo',
  'Blue Mist',
];

// Allowed emoji reactions
const ALLOWED_EMOJIS = ['👍', '❤️', '😮', '😂', '😢', '👀'];

// Generate random anonymous identity
const generateAnonymousIdentity = (): string => {
  return ANONYMOUS_IDENTITIES[Math.floor(Math.random() * ANONYMOUS_IDENTITIES.length)];
};

interface GhostNoteCreatorProps {
  visible: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export const GhostNoteCreator: React.FC<GhostNoteCreatorProps> = ({
  visible,
  onClose,
  onSuccess,
}) => {
  const [content, setContent] = useState('');
  const [selectedLocation, setSelectedLocation] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const [anonymousName, setAnonymousName] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showSafetyTooltip, setShowSafetyTooltip] = useState(false);
  const [locationPermissionGranted, setLocationPermissionGranted] = useState(false);
  const [userLocation, setUserLocation] = useState<Region | null>(null);
  const [mapRegion, setMapRegion] = useState<Region | null>(null);
  const mapRef = useRef<MapView>(null);

  // Initialize anonymous name and location on mount
  useEffect(() => {
    if (visible) {
      setAnonymousName(generateAnonymousIdentity());
      requestLocationPermission();
    }
  }, [visible]);

  // Request location permission
  const requestLocationPermission = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === 'granted') {
        setLocationPermissionGranted(true);
        const location = await Location.getCurrentPositionAsync({});
        const region: Region = {
          latitude: location.coords.latitude,
          longitude: location.coords.longitude,
          latitudeDelta: 0.01,
          longitudeDelta: 0.01,
        };
        setUserLocation(region);
        setMapRegion(region);
        setSelectedLocation({
          latitude: location.coords.latitude,
          longitude: location.coords.longitude,
        });
      } else {
        Alert.alert(
          'Location Permission Required',
          'Enable location to use GhostNote. GhostNotes are location-based anonymous messages.',
          [
            { text: 'Cancel', style: 'cancel', onPress: onClose },
            {
              text: 'Enable',
              onPress: async () => {
                await Location.requestForegroundPermissionsAsync();
                requestLocationPermission();
              },
            },
          ]
        );
      }
    } catch (error) {
      console.error('Location permission error:', error);
      Alert.alert('Error', 'Failed to get location permission');
    }
  };

  // Handle map press to select location
  const handleMapPress = (event: any) => {
    if (event?.nativeEvent?.coordinate) {
      const { latitude, longitude } = event.nativeEvent.coordinate;
      setSelectedLocation({ latitude, longitude });
    }
  };

  // Calculate tile_id from coordinates (simplified)
  const calculateTileId = (lat: number, lng: number): string => {
    // Simple tile calculation - in production, use proper geohash or tile system
    const tileSize = 0.001; // ~100m
    const tileLat = Math.floor(lat / tileSize);
    const tileLng = Math.floor(lng / tileSize);
    return `${tileLat}_${tileLng}`;
  };

  // Moderation check
  const checkContentModeration = (text: string): { valid: boolean; reason?: string } => {
    const lowerText = text.toLowerCase();

    // Check for personal names (basic check)
    const namePatterns = [
      /\b(phone|number|call|text|dm|message)\s*:?\s*[\d\s\-\(\)]+\b/i,
      /\b\d{10,}\b/, // Phone numbers
      /\b[A-Z][a-z]+\s+[A-Z][a-z]+\b/, // Potential full names
    ];

    for (const pattern of namePatterns) {
      if (pattern.test(text)) {
        return { valid: false, reason: 'Personal information detected' };
      }
    }

    // Check for vulgarity (basic keywords - in production, use proper moderation API)
    const vulgarWords = ['vulgar', 'explicit', 'adult']; // Add more as needed
    for (const word of vulgarWords) {
      if (lowerText.includes(word)) {
        return { valid: false, reason: 'Inappropriate content detected' };
      }
    }

    return { valid: true };
  };

  // Handle submit
  const handleSubmit = async () => {
    // Validation
    if (!content.trim()) {
      Alert.alert('Error', 'Please write your GhostNote');
      return;
    }

    if (content.length > 120) {
      Alert.alert('Error', 'GhostNote must be 120 characters or less');
      return;
    }

    if (!selectedLocation) {
      Alert.alert('Error', 'Please select a location on the map');
      return;
    }

    // Moderation check
    const moderation = checkContentModeration(content);
    if (!moderation.valid) {
      Alert.alert(
        'Content Violation',
        `GhostNotes must remain safe and anonymous. ${moderation.reason || 'Please revise your message.'}`
      );
      return;
    }

    setIsSubmitting(true);

    try {
      const tileId = calculateTileId(selectedLocation.latitude, selectedLocation.longitude);
      
      const result = await ghostNoteAPI.create({
        content: content.trim(),
        lat: selectedLocation.latitude,
        lng: selectedLocation.longitude,
        radius: 1000, // 1km radius
        anonymous_name: anonymousName,
        tile_id: tileId,
      });

      if (result.success || result.id) {
        Alert.alert('Success', 'GhostNote dropped successfully! 👻');
        // Reset form
        setContent('');
        setSelectedLocation(null);
        setAnonymousName(generateAnonymousIdentity());
        onSuccess?.();
        onClose();
      } else {
        throw new Error(result.error || 'Failed to create GhostNote');
      }
    } catch (error: any) {
      console.error('GhostNote creation error:', error);
      
      // GhostNote creation should not fail with mock mode, but just in case
      Alert.alert(
        'Error', 
        'Failed to drop GhostNote. Please try again. If the issue persists, ensure the backend server is running or try restarting the app.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={false}
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.container} edges={['top']}>
        {/* Header */}
        <View style={styles.header}>
          <Pressable onPress={onClose} style={styles.closeButton}>
            <X size={24} color="#000" />
          </Pressable>
          <View style={styles.headerTitleContainer}>
            <Ghost size={24} color="#8B5CF6" />
            <Text style={styles.headerTitle}>Drop GhostNote</Text>
          </View>
          <View style={styles.closeButton} />
        </View>

        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          {/* Safety Tooltip */}
          {showSafetyTooltip && (
            <View style={styles.safetyTooltip}>
              <View style={styles.safetyTooltipHeader}>
                <AlertCircle size={20} color="#FF6B6B" />
                <Text style={styles.safetyTooltipTitle}>Guidelines for GhostNotes</Text>
                <Pressable onPress={() => setShowSafetyTooltip(false)}>
                  <X size={18} color="#666" />
                </Pressable>
              </View>
              <View style={styles.safetyTooltipContent}>
                <Text style={styles.safetyTooltipItem}>• Don't mention real names</Text>
                <Text style={styles.safetyTooltipItem}>• Don't mention phone numbers</Text>
                <Text style={styles.safetyTooltipItem}>• No vulgarity or adult content</Text>
                <Text style={styles.safetyTooltipItem}>• No harassment</Text>
                <Text style={styles.safetyTooltipItem}>
                  • Only share safe, anonymous micro-messages
                </Text>
                <Text style={styles.safetyTooltipWarning}>
                  (Violation will auto-delete the GhostNote)
                </Text>
              </View>
            </View>
          )}

          {/* Text Input */}
          <View style={styles.inputSection}>
            <View style={styles.inputHeader}>
              <Text style={styles.inputLabel}>Your GhostNote</Text>
              <Text style={styles.characterCount}>
                {content.length}/120
              </Text>
            </View>
            <TextInput
              style={styles.textInput}
              placeholder="Write your GhostNote..."
              placeholderTextColor="#999"
              value={content}
              onChangeText={setContent}
              multiline
              maxLength={120}
              textAlignVertical="top"
              onFocus={() => setShowSafetyTooltip(true)}
            />
            <Pressable
              style={styles.safetyButton}
              onPress={() => setShowSafetyTooltip(!showSafetyTooltip)}
            >
              <AlertCircle size={16} color="#FF6B6B" />
              <Text style={styles.safetyButtonText}>Safety Guidelines</Text>
            </Pressable>
          </View>

          {/* Anonymous Identity Display */}
          <View style={styles.identitySection}>
            <Text style={styles.identityLabel}>Your Anonymous Identity</Text>
            <View style={styles.identityCard}>
              <Ghost size={20} color="#8B5CF6" />
              <Text style={styles.identityName}>{anonymousName}</Text>
            </View>
          </View>

          {/* Location Picker */}
          <View style={styles.locationSection}>
            <View style={styles.locationHeader}>
              <MapPin size={20} color="#3B82F6" />
              <Text style={styles.locationLabel}>Select Drop Location</Text>
            </View>
            {locationPermissionGranted && mapRegion ? (
              <View style={styles.mapContainer}>
                <MapView
                  ref={mapRef}
                  style={styles.map}
                  initialRegion={mapRegion}
                  onPress={handleMapPress}
                  showsUserLocation={true}
                  showsMyLocationButton={true}
                >
                  {selectedLocation && (
                    <Marker
                      coordinate={selectedLocation}
                      title="GhostNote Drop Point"
                      description="Tap map to change location"
                    >
                      <View style={styles.markerContainer}>
                        <Ghost size={32} color="#8B5CF6" />
                      </View>
                    </Marker>
                  )}
                </MapView>
                {selectedLocation && (
                  <View style={styles.locationInfo}>
                    <Text style={styles.locationInfoText}>
                      📍 {selectedLocation.latitude.toFixed(6)}, {selectedLocation.longitude.toFixed(6)}
                    </Text>
                    <Text style={styles.locationInfoSubtext}>
                      Visible within 1km radius for 24 hours
                    </Text>
                  </View>
                )}
              </View>
            ) : (
              <View style={styles.locationPlaceholder}>
                <MapPin size={48} color="#ccc" />
                <Text style={styles.locationPlaceholderText}>
                  Enable location to select drop point
                </Text>
              </View>
            )}
          </View>

          {/* Submit Button */}
          <Pressable
            style={[
              styles.submitButton,
              (!selectedLocation || !content.trim() || isSubmitting) && styles.submitButtonDisabled,
            ]}
            onPress={handleSubmit}
            disabled={!selectedLocation || !content.trim() || isSubmitting}
          >
            {isSubmitting ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <Ghost size={20} color="#fff" />
                <Text style={styles.submitButtonText}>Drop GhostNote</Text>
              </>
            )}
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
};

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
  headerTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#000',
  },
  content: {
    flex: 1,
    padding: 16,
  },
  safetyTooltip: {
    backgroundColor: '#FFF5F5',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#FEE2E2',
  },
  safetyTooltipHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  safetyTooltipTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
    color: '#DC2626',
    marginLeft: 8,
  },
  safetyTooltipContent: {
    gap: 6,
  },
  safetyTooltipItem: {
    fontSize: 14,
    color: '#991B1B',
    lineHeight: 20,
  },
  safetyTooltipWarning: {
    fontSize: 12,
    color: '#DC2626',
    fontWeight: '600',
    marginTop: 8,
    fontStyle: 'italic',
  },
  inputSection: {
    marginBottom: 20,
  },
  inputHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  inputLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
  },
  characterCount: {
    fontSize: 14,
    color: '#666',
  },
  textInput: {
    fontSize: 16,
    color: '#000',
    minHeight: 120,
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e9ecef',
    marginBottom: 8,
  },
  safetyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
  },
  safetyButtonText: {
    fontSize: 12,
    color: '#FF6B6B',
    fontWeight: '500',
  },
  identitySection: {
    marginBottom: 20,
  },
  identityLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
    marginBottom: 8,
  },
  identityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F3E8FF',
    padding: 12,
    borderRadius: 12,
    gap: 8,
  },
  identityName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#8B5CF6',
  },
  locationSection: {
    marginBottom: 20,
  },
  locationHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  locationLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
  },
  mapContainer: {
    height: 300,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  map: {
    flex: 1,
  },
  markerContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  locationInfo: {
    position: 'absolute',
    bottom: 12,
    left: 12,
    right: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  locationInfoText: {
    fontSize: 12,
    color: '#000',
    fontWeight: '600',
    marginBottom: 4,
  },
  locationInfoSubtext: {
    fontSize: 11,
    color: '#666',
  },
  locationPlaceholder: {
    height: 300,
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e9ecef',
    borderStyle: 'dashed',
  },
  locationPlaceholderText: {
    fontSize: 14,
    color: '#999',
    marginTop: 12,
  },
  submitButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#8B5CF6',
    paddingVertical: 16,
    borderRadius: 12,
    gap: 8,
    marginBottom: 20,
  },
  submitButtonDisabled: {
    backgroundColor: '#ccc',
  },
  submitButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#fff',
  },
});

