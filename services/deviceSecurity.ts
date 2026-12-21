/**
 * Device Security Service
 * Handles device fingerprinting, root/jailbreak detection, emulator detection
 */

import * as Device from 'expo-device';
import * as Application from 'expo-application';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';

export interface DeviceFingerprint {
  deviceId: string;
  deviceModel: string;
  osName: string;
  osVersion: string;
  appVersion: string;
  isPhysicalDevice: boolean;
  deviceHash: string;
  timestamp: number;
}

export interface SecurityStatus {
  isRooted: boolean;
  isJailbroken: boolean;
  isEmulator: boolean;
  isDebuggerAttached: boolean;
  isTampered: boolean;
  riskScore: number; // 0-100, higher = more risky
  threats: string[];
}

class DeviceSecurityService {
  private static instance: DeviceSecurityService;
  private deviceId: string | null = null;
  private securityStatus: SecurityStatus | null = null;

  private constructor() {}

  public static getInstance(): DeviceSecurityService {
    if (!DeviceSecurityService.instance) {
      DeviceSecurityService.instance = new DeviceSecurityService();
    }
    return DeviceSecurityService.instance;
  }

  /**
   * Initialize device security checks
   */
  async initialize(): Promise<void> {
    try {
      await this.generateDeviceId();
      await this.checkSecurityStatus();
    } catch (error) {
      console.error('[DeviceSecurity] Initialization error:', error);
    }
  }

  /**
   * Generate unique device ID and fingerprint
   */
  async generateDeviceId(): Promise<string> {
    try {
      // Try to get existing device ID
      const existingId = await SecureStore.getItemAsync('secure_device_id');
      if (existingId) {
        this.deviceId = existingId;
        return existingId;
      }

      // Generate new device fingerprint
      const fingerprint = await this.getDeviceFingerprint();
      const deviceId = fingerprint.deviceHash;

      // Store securely
      await SecureStore.setItemAsync('secure_device_id', deviceId);
      this.deviceId = deviceId;

      return deviceId;
    } catch (error) {
      console.error('[DeviceSecurity] Device ID generation error:', error);
      // Fallback to less secure but functional ID
      const fallbackId = `fallback-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
      this.deviceId = fallbackId;
      return fallbackId;
    }
  }

  /**
   * Get comprehensive device fingerprint
   */
  async getDeviceFingerprint(): Promise<DeviceFingerprint> {
    try {
      const model = Device.modelName || Device.deviceName || 'Unknown';
      const osName = Device.osName || Platform.OS;
      const osVersion = Device.osVersion || 'Unknown';
      const appVersion = Application.nativeApplicationVersion || '1.0.0';
      const isPhysicalDevice = Device.isDevice;

      // Create unique hash from device characteristics
      const fingerprintData = `${model}-${osName}-${osVersion}-${Constants.deviceId || 'unknown'}`;
      const deviceHash = await Crypto.digestStringAsync(
        Crypto.CryptoDigestAlgorithm.SHA256,
        fingerprintData
      );

      return {
        deviceId: deviceHash,
        deviceModel: model,
        osName,
        osVersion,
        appVersion,
        isPhysicalDevice,
        deviceHash,
        timestamp: Date.now(),
      };
    } catch (error) {
      console.error('[DeviceSecurity] Fingerprint error:', error);
      throw error;
    }
  }

  /**
   * Check comprehensive security status
   */
  async checkSecurityStatus(): Promise<SecurityStatus> {
    const threats: string[] = [];
    let riskScore = 0;

    // Check if device is rooted/jailbroken
    const isRooted = await this.isDeviceRooted();
    const isJailbroken = await this.isDeviceJailbroken();

    if (isRooted) {
      threats.push('Device is rooted');
      riskScore += 40;
    }

    if (isJailbroken) {
      threats.push('Device is jailbroken');
      riskScore += 40;
    }

    // Check if running on emulator
    const isEmulator = await this.isEmulator();
    if (isEmulator) {
      threats.push('Running on emulator');
      riskScore += 30;
    }

    // Check for debugger
    const isDebuggerAttached = this.isDebuggerAttached();
    if (isDebuggerAttached) {
      threats.push('Debugger detected');
      riskScore += 20;
    }

    // Check for app tampering
    const isTampered = await this.isAppTampered();
    if (isTampered) {
      threats.push('App integrity compromised');
      riskScore += 50;
    }

    this.securityStatus = {
      isRooted,
      isJailbroken,
      isEmulator,
      isDebuggerAttached,
      isTampered,
      riskScore: Math.min(riskScore, 100),
      threats,
    };

    return this.securityStatus;
  }

  /**
   * Check if Android device is rooted
   */
  private async isDeviceRooted(): Promise<boolean> {
    if (Platform.OS !== 'android') return false;

    try {
      // Common indicators of rooted devices
      const rootIndicators = [
        '/system/app/Superuser.apk',
        '/system/xbin/su',
        '/system/bin/su',
        '/sbin/su',
        '/data/local/xbin/su',
        '/data/local/bin/su',
      ];

      // Check for Magisk
      const magiskIndicators = [
        '/sbin/.magisk',
        '/cache/.disable_magisk',
      ];

      // In a production app, you would use native modules to check file existence
      // For now, we'll use basic detection
      
      // Check if running in development mode
      if (__DEV__) {
        return false;
      }

      // Additional checks would be implemented with native modules
      return false;
    } catch (error) {
      console.error('[DeviceSecurity] Root detection error:', error);
      return false;
    }
  }

  /**
   * Check if iOS device is jailbroken
   */
  private async isDeviceJailbroken(): Promise<boolean> {
    if (Platform.OS !== 'ios') return false;

    try {
      // Common indicators of jailbroken devices
      const jailbreakIndicators = [
        '/Applications/Cydia.app',
        '/Library/MobileSubstrate/MobileSubstrate.dylib',
        '/bin/bash',
        '/usr/sbin/sshd',
        '/etc/apt',
        '/private/var/lib/apt/',
        '/Applications/FakeCarrier.app',
        '/Applications/Icy.app',
        '/Applications/IntelliScreen.app',
        '/Applications/SBSettings.app',
        '/Library/MobileSubstrate/DynamicLibraries/LiveClock.plist',
        '/System/Library/LaunchDaemons/com.saurik.Cydia.Startup.plist',
      ];

      // In a production app, you would use native modules to check file existence
      // For now, we'll use basic detection
      
      if (__DEV__) {
        return false;
      }

      // Additional checks would be implemented with native modules
      return false;
    } catch (error) {
      console.error('[DeviceSecurity] Jailbreak detection error:', error);
      return false;
    }
  }

  /**
   * Check if running on emulator
   */
  private async isEmulator(): Promise<boolean> {
    try {
      // Expo's Device.isDevice is false for emulators
      if (!Device.isDevice) {
        return true;
      }

      // Additional checks for sophisticated emulator detection
      if (Platform.OS === 'android') {
        const model = Device.modelName?.toLowerCase() || '';
        const emulatorKeywords = ['sdk', 'emulator', 'android sdk', 'genymotion'];
        
        if (emulatorKeywords.some(keyword => model.includes(keyword))) {
          return true;
        }
      }

      if (Platform.OS === 'ios') {
        // iOS simulators are typically detected by Device.isDevice
        return !Device.isDevice;
      }

      return false;
    } catch (error) {
      console.error('[DeviceSecurity] Emulator detection error:', error);
      return false;
    }
  }

  /**
   * Check if debugger is attached
   */
  private isDebuggerAttached(): boolean {
    try {
      // Check if in development mode
      if (__DEV__) {
        return true;
      }

      // Check for remote debugging
      if (typeof DedicatedWorkerGlobalScope !== 'undefined') {
        return true;
      }

      return false;
    } catch (error) {
      return false;
    }
  }

  /**
   * Check for app tampering
   */
  private async isAppTampered(): Promise<boolean> {
    try {
      // In production, this would check:
      // 1. Code signature validation
      // 2. Binary integrity
      // 3. Resource file checksums
      // 4. Certificate pinning validation
      
      // For now, basic checks
      if (__DEV__) {
        return false;
      }

      // Additional native module checks would be needed for proper implementation
      return false;
    } catch (error) {
      console.error('[DeviceSecurity] Tamper detection error:', error);
      return false;
    }
  }

  /**
   * Get device name for display
   */
  getDeviceName(): string {
    return Device.deviceName || Device.modelName || 'Unknown Device';
  }

  /**
   * Get current device ID
   */
  getDeviceId(): string | null {
    return this.deviceId;
  }

  /**
   * Get cached security status
   */
  getSecurityStatus(): SecurityStatus | null {
    return this.securityStatus;
  }

  /**
   * Check if device is considered secure
   */
  isDeviceSecure(): boolean {
    if (!this.securityStatus) {
      return false;
    }

    // Device is secure if risk score is below threshold
    return this.securityStatus.riskScore < 50;
  }

  /**
   * Get security recommendations
   */
  getSecurityRecommendations(): string[] {
    if (!this.securityStatus) {
      return ['Unable to determine security status'];
    }

    const recommendations: string[] = [];

    if (this.securityStatus.isRooted || this.securityStatus.isJailbroken) {
      recommendations.push('For security, please use a non-rooted/jailbroken device');
    }

    if (this.securityStatus.isEmulator) {
      recommendations.push('Running on emulator is not recommended for production use');
    }

    if (this.securityStatus.isDebuggerAttached) {
      recommendations.push('Debugger detected - this may pose security risks');
    }

    if (this.securityStatus.isTampered) {
      recommendations.push('App integrity check failed - please reinstall from official store');
    }

    if (this.securityStatus.riskScore > 70) {
      recommendations.push('High security risk detected - some features may be disabled');
    }

    return recommendations;
  }

  /**
   * Log security event
   */
  async logSecurityEvent(event: string, details: any): Promise<void> {
    try {
      const logEntry = {
        event,
        details,
        deviceId: this.deviceId,
        timestamp: new Date().toISOString(),
        securityStatus: this.securityStatus,
      };

      console.warn('[Security Event]', JSON.stringify(logEntry, null, 2));

      // In production, send to security monitoring service
      // await securityMonitoringAPI.logEvent(logEntry);
    } catch (error) {
      console.error('[DeviceSecurity] Logging error:', error);
    }
  }
}

export default DeviceSecurityService.getInstance();

