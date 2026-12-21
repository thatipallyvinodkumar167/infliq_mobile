import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable, Modal, ScrollView, Dimensions, Alert, ActivityIndicator } from 'react-native';
import { Image } from 'expo-image';
import * as ImageManipulator from 'expo-image-manipulator';
import { RotateCw, RotateCcw, ZoomIn, ZoomOut, Crop, X, Check, Maximize2 } from 'lucide-react-native';
import { SafeAreaProvider, SafeAreaView, initialWindowMetrics } from 'react-native-safe-area-context';

interface ImageEditorProps {
  visible: boolean;
  imageUri: string;
  onSave: (editedImageUri: string) => void;
  onCancel: () => void;
  aspectRatio?: [number, number]; // [width, height] ratio
}

export default function ImageEditor({ 
  visible, 
  imageUri, 
  onSave, 
  onCancel,
  aspectRatio = [1, 1] // Default square
}: ImageEditorProps) {
  const [rotation, setRotation] = useState(0);
  const [scale, setScale] = useState(1);
  const [flipHorizontal, setFlipHorizontal] = useState(false);
  const [flipVertical, setFlipVertical] = useState(false);
  const [saving, setSaving] = useState(false);

  const resetEditor = () => {
    setRotation(0);
    setScale(1);
    setFlipHorizontal(false);
    setFlipVertical(false);
  };

  const handleRotate = (direction: 'left' | 'right') => {
    setRotation(prev => prev + (direction === 'right' ? 90 : -90));
  };

  const handleZoom = (direction: 'in' | 'out') => {
    setScale(prev => {
      const newScale = direction === 'in' ? prev * 1.1 : prev * 0.9;
      return Math.max(0.5, Math.min(3, newScale)); // Limit between 0.5x and 3x
    });
  };

  const handleFlip = (direction: 'horizontal' | 'vertical') => {
    if (direction === 'horizontal') {
      setFlipHorizontal(prev => !prev);
    } else {
      setFlipVertical(prev => !prev);
    }
  };

  const handleCrop = async () => {
    try {
      // For now, we'll use the built-in crop from image picker
      // Advanced crop would require a more complex library
      Alert.alert(
        'Crop Image',
        'Use the image picker\'s built-in crop feature, or we can add advanced cropping later.',
        [{ text: 'OK' }]
      );
    } catch (error) {
      console.error('Crop error:', error);
    }
  };

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const { width } = Dimensions.get('window');
      let manipulatedImage = { uri: imageUri };

      // Apply rotation
      if (rotation !== 0) {
        manipulatedImage = await ImageManipulator.manipulateAsync(
          manipulatedImage.uri,
          [{ rotate: rotation }],
          { compress: 0.9, format: ImageManipulator.SaveFormat.JPEG }
        );
      }

      // Apply flips
      const actions: ImageManipulator.Action[] = [];
      if (flipHorizontal) {
        actions.push({ flip: ImageManipulator.FlipType.Horizontal });
      }
      if (flipVertical) {
        actions.push({ flip: ImageManipulator.FlipType.Vertical });
      }

      if (actions.length > 0) {
        manipulatedImage = await ImageManipulator.manipulateAsync(
          manipulatedImage.uri,
          actions,
          { compress: 0.9, format: ImageManipulator.SaveFormat.JPEG }
        );
      }

      // Apply resize if scale is not 1
      if (scale !== 1) {
        const imageInfo = await ImageManipulator.manipulateAsync(
          manipulatedImage.uri,
          [],
          { format: ImageManipulator.SaveFormat.JPEG }
        );
        
        // Get original dimensions and calculate new size
        // Note: We can't get exact dimensions without loading the image, so we'll use a percentage
        manipulatedImage = await ImageManipulator.manipulateAsync(
          manipulatedImage.uri,
          [{ resize: { width: Math.round(width * scale) } }],
          { compress: 0.9, format: ImageManipulator.SaveFormat.JPEG }
        );
      }

      onSave(manipulatedImage.uri);
      resetEditor();
    } catch (error) {
      console.error('Error saving edited image:', error);
      Alert.alert('Error', 'Failed to save edited image. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    resetEditor();
    onCancel();
  };

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      statusBarTranslucent
      onRequestClose={handleCancel}
    >
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerSide}>
            <Pressable
              onPress={handleCancel}
              style={styles.headerButton}
              hitSlop={8}
              accessibilityLabel="Close"
            >
              <X size={24} color="#111827" />
            </Pressable>
          </View>
          <Text style={styles.headerTitle} numberOfLines={1}>Edit Image</Text>
          <View style={[styles.headerSide, styles.headerSideRight]}>
            <Pressable
              onPress={handleSave}
              disabled={saving}
              style={styles.submitButton}
              hitSlop={8}
              accessibilityLabel="Done"
            >
              {saving ? (
                <ActivityIndicator color="#0095f6" size="small" />
              ) : (
                <>
                  <Check size={18} color="#0095f6" />
                  <Text style={styles.submitText}>Done</Text>
                </>
              )}
            </Pressable>
          </View>
        </View>

        {/* Image Preview */}
        <View style={styles.imageContainer}>
          <Image
            source={{ uri: imageUri }}
            style={[
              styles.previewImage,
              {
                transform: [
                  { rotate: `${rotation}deg` },
                  { scaleX: flipHorizontal ? -1 : 1 },
                  { scaleY: flipVertical ? -1 : 1 },
                  { scale: scale },
                ],
              },
            ]}
            contentFit="contain"
          />
        </View>

        {/* Controls */}
        <View style={styles.controls}>
          <ScrollView 
            horizontal 
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.controlsScroll}
          >
            {/* Rotate Left */}
            <Pressable 
              style={styles.controlButton}
              onPress={() => handleRotate('left')}
            >
              <RotateCcw size={24} color="#000" />
              <Text style={styles.controlLabel}>Rotate Left</Text>
            </Pressable>

            {/* Rotate Right */}
            <Pressable 
              style={styles.controlButton}
              onPress={() => handleRotate('right')}
            >
              <RotateCw size={24} color="#000" />
              <Text style={styles.controlLabel}>Rotate Right</Text>
            </Pressable>

            {/* Zoom In */}
            <Pressable 
              style={styles.controlButton}
              onPress={() => handleZoom('in')}
            >
              <ZoomIn size={24} color="#000" />
              <Text style={styles.controlLabel}>Zoom In</Text>
            </Pressable>

            {/* Zoom Out */}
            <Pressable 
              style={styles.controlButton}
              onPress={() => handleZoom('out')}
            >
              <ZoomOut size={24} color="#000" />
              <Text style={styles.controlLabel}>Zoom Out</Text>
            </Pressable>

            {/* Flip Horizontal */}
            <Pressable 
              style={[styles.controlButton, flipHorizontal && styles.controlButtonActive]}
              onPress={() => handleFlip('horizontal')}
            >
              <Maximize2 size={24} color={flipHorizontal ? "#0095f6" : "#000"} style={{ transform: [{ rotate: '90deg' }] }} />
              <Text style={[styles.controlLabel, flipHorizontal && styles.controlLabelActive]}>
                Flip H
              </Text>
            </Pressable>

            {/* Flip Vertical */}
            <Pressable 
              style={[styles.controlButton, flipVertical && styles.controlButtonActive]}
              onPress={() => handleFlip('vertical')}
            >
              <Maximize2 size={24} color={flipVertical ? "#0095f6" : "#000"} />
              <Text style={[styles.controlLabel, flipVertical && styles.controlLabelActive]}>
                Flip V
              </Text>
            </Pressable>

            {/* Reset */}
            <Pressable 
              style={styles.controlButton}
              onPress={resetEditor}
            >
              <X size={24} color="#000" />
              <Text style={styles.controlLabel}>Reset</Text>
            </Pressable>
          </ScrollView>
        </View>

        {/* Info */}
        <View style={styles.infoContainer}>
          <Text style={styles.infoText}>
            Tip: Use the image picker's crop feature first, then use these tools to fine-tune.
          </Text>
        </View>
      </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    flexGrow: 0,
    flexShrink: 0,
    minHeight: 56,
    paddingHorizontal: 8,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
    zIndex: 10,
    elevation: 10,
  },
  headerSide: {
    flex: 1,
    height: 44,
    justifyContent: 'center',
  },
  headerSideRight: {
    alignItems: 'flex-end',
  },
  headerButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitButton: {
    minWidth: 72,
    height: 44,
    paddingHorizontal: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  submitText: {
    color: '#0095f6',
    fontSize: 16,
    fontWeight: '700',
  },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 18,
    fontWeight: '600',
    color: '#111827',
  },
  imageContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#000',
    overflow: 'hidden',
  },
  previewImage: {
    width: '100%',
    height: '100%',
  },
  controls: {
    flexGrow: 0,
    flexShrink: 0,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
    paddingVertical: 16,
  },
  controlsScroll: {
    paddingHorizontal: 16,
    gap: 16,
  },
  controlButton: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    minWidth: 100,
    gap: 8,
  },
  controlButtonActive: {
    backgroundColor: '#e3f2fd',
  },
  controlLabel: {
    fontSize: 12,
    color: '#000',
    fontWeight: '500',
  },
  controlLabelActive: {
    color: '#0095f6',
  },
  infoContainer: {
    flexGrow: 0,
    flexShrink: 0,
    padding: 16,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  infoText: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
  },
});

