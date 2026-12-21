import { Platform, Alert, DeviceEventEmitter, AppState } from 'react-native';
import { NativeScreenshotProtection, NATIVE_EVENTS } from './nativeScreenshotProtection';

export class ScreenshotProtectionService {
  private static isActive = false;
  private static listeners: any[] = [];

  static async activate(): Promise<boolean> {
    if (this.isActive) {
      return true;
    }

    try {
      // Try to enable native protection first
      const nativeEnabled = await NativeScreenshotProtection.enableNativeProtection();
      
      if (nativeEnabled) {
        this.setupNativeListeners();
      } else {
        // Fallback to JS-based detection
        if (Platform.OS === 'ios') {
          this.setupIOSProtection();
        } else if (Platform.OS === 'android') {
          this.setupAndroidProtection();
        }
      }

      this.isActive = true;
      console.log('🛡️ Screenshot protection activated');
      
      // Show user notification about protection level
      const support = await NativeScreenshotProtection.checkNativeSupport();
      if (support.canBlockScreenshots) {
        Alert.alert(
          'Screenshot Protection Active',
          'Screenshots are now blocked at the system level.',
          [{ text: 'OK', style: 'default' }]
        );
      } else {
        Alert.alert(
          'Screenshot Detection Active',
          'Screenshot attempts will be detected and reported.',
          [{ text: 'OK', style: 'default' }]
        );
      }
      
      return true;
    } catch (error) {
      console.error('Failed to activate screenshot protection:', error);
      return false;
    }
  }

  static async deactivate(): Promise<void> {
    if (!this.isActive) {
      return;
    }

    // Disable native protection
    await NativeScreenshotProtection.disableNativeProtection();

    this.listeners.forEach(listener => listener.remove());
    this.listeners = [];

    this.isActive = false;
    console.log('🔓 Screenshot protection deactivated');
  }

  private static setupNativeListeners(): void {
    // Listen for native screenshot events
    const blockedListener = DeviceEventEmitter.addListener('screenshot-blocked', (data) => {
      console.log('🚫 Native screenshot blocked:', data);
      Alert.alert(
        'Screenshot Blocked',
        'Screenshot was blocked by system-level protection.',
        [{ text: 'OK', style: 'default' }]
      );
    });

    const takenListener = DeviceEventEmitter.addListener('screenshot-taken', (data) => {
      console.warn('📸 Screenshot taken despite protection:', data);
      Alert.alert(
        'Screenshot Detected',
        'A screenshot was taken. This incident has been logged.',
        [{ text: 'OK', style: 'default' }]
      );
    });

    this.listeners.push(blockedListener, takenListener);
  }

  private static setupIOSProtection(): void {
    console.log('📱 iOS screenshot protection setup');
    
    const listener = DeviceEventEmitter.addListener('screenshot-detected', () => {
      this.handleScreenshotDetected();
    });
    
    this.listeners.push(listener);
  }

  private static setupAndroidProtection(): void {
    console.log('🤖 Android screenshot protection setup');
    
    const listener = DeviceEventEmitter.addListener('screenshot-detected', () => {
      this.handleScreenshotDetected();
    });
    
    this.listeners.push(listener);
  }

  private static handleScreenshotDetected(): void {
    console.warn('🚨 Screenshot attempt detected!');
    
    Alert.alert(
      'Screenshot Blocked',
      'Screenshots are not allowed in this conversation to protect privacy.',
      [{ text: 'Understood', style: 'default' }]
    );

    DeviceEventEmitter.emit('screenshot-attempt', {
      timestamp: new Date().toISOString(),
      platform: Platform.OS,
    });
  }

  static isProtectionActive(): boolean {
    return this.isActive;
  }

  static simulateScreenshotAttempt(): void {
    if (this.isActive) {
      // Use native protection simulation if available
      if (NativeScreenshotProtection.isProtectionActive()) {
        NativeScreenshotProtection.simulateScreenshotAttempt();
      } else {
        // Fallback to basic detection
        DeviceEventEmitter.emit('screenshot-detected');
      }
    } else {
      Alert.alert(
        'Screenshot Protection Disabled',
        'Screenshot protection is currently disabled. Enable it in chat settings to test.',
        [{ text: 'OK', style: 'default' }]
      );
    }
  }

  static async checkDeviceCapabilities(): Promise<{
    canPreventScreenshots: boolean;
    canDetectScreenshots: boolean;
    platform: string;
  }> {
    return {
      canPreventScreenshots: Platform.OS === 'android',
      canDetectScreenshots: true,
      platform: Platform.OS,
    };
  }
}

// Helper functions for easier usage
export const enableScreenshotProtection = async (): Promise<boolean> => {
  return ScreenshotProtectionService.activate();
};

export const disableScreenshotProtection = async (): Promise<void> => {
  return ScreenshotProtectionService.deactivate();
};

export const isScreenshotProtectionActive = (): boolean => {
  return ScreenshotProtectionService.isProtectionActive();
}; 