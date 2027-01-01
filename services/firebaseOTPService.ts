import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { authAPI } from './api';

// Safely load @react-native-firebase/auth when native Firebase is configured.
function getFirebaseAuth(): { auth: any; error: string | null } {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const authMod = require('@react-native-firebase/auth');
    const fbAuth = authMod?.default;
    if (typeof fbAuth === 'function') {
      return { auth: fbAuth(), error: null };
    }
    if (typeof authMod?.getAuth === 'function') {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const appMod = require('@react-native-firebase/app');
      const app = typeof appMod?.getApp === 'function' ? appMod.getApp() : undefined;
      return { auth: app ? authMod.getAuth(app) : authMod.getAuth(), error: null };
    }
    return { auth: null, error: 'Firebase Auth module is unavailable in this build.' };
  } catch (err: any) {
    const msg = err?.message ? String(err.message) : 'Native Firebase module not initialized in this build.';
    return { auth: null, error: msg };
  }
}

export interface FirebaseOTPResponse {
  success: boolean;
  message?: string;
  error?: string;
  confirmation?: any;
  idToken?: string;
}

export interface FirebaseLoginResponse {
  success: boolean;
  token?: string;
  user?: any;
  error?: string;
}

export interface FirebaseRegisterResponse {
  success: boolean;
  token?: string;
  user?: any;
  error?: string;
}

export class FirebaseOTPService {
  private static instance: FirebaseOTPService;
  private readonly OTP_STORAGE_KEY = 'infliq_firebase_otp_phone';
  private readonly OTP_EXPIRY_KEY = 'infliq_firebase_otp_expiry';
  private confirmation: any = null;

  static getInstance(): FirebaseOTPService {
    if (!FirebaseOTPService.instance) {
      FirebaseOTPService.instance = new FirebaseOTPService();
    }
    return FirebaseOTPService.instance;
  }

  /**
   * Format phone number to international format
   */
  private formatPhoneNumber(phoneNumber: string): string {
    const trimmed = phoneNumber.trim();
    const cleaned = trimmed.replace(/\D/g, '');
    if (trimmed.startsWith('+')) {
      return `+${cleaned}`;
    }
    if (cleaned.length === 10) {
      return `+91${cleaned}`;
    }
    return `+${cleaned}`;
  }

  /**
   * Validate phone number format
   */
  private validatePhoneNumber(phoneNumber: string): boolean {
    const formatted = this.formatPhoneNumber(phoneNumber);
    // Basic validation: should start with + and have 10-15 digits
    return /^\+[1-9]\d{9,14}$/.test(formatted);
  }

  /**
   * Store OTP session data
   */
  private async storeOTPSession(phoneNumber: string): Promise<void> {
    const expiryTime = Date.now() + (5 * 60 * 1000); // 5 minutes
    await AsyncStorage.setItem(this.OTP_STORAGE_KEY, phoneNumber);
    await AsyncStorage.setItem(this.OTP_EXPIRY_KEY, expiryTime.toString());
  }

  /**
   * Check if OTP session is valid
   */
  private async isOTPSessionValid(): Promise<boolean> {
    try {
      const expiryTime = await AsyncStorage.getItem(this.OTP_EXPIRY_KEY);
      if (!expiryTime) return false;
      
      return Date.now() < parseInt(expiryTime);
    } catch {
      return false;
    }
  }

  /**
   * Clear OTP session data
   */
  private async clearOTPSession(): Promise<void> {
    await AsyncStorage.removeItem(this.OTP_STORAGE_KEY);
    await AsyncStorage.removeItem(this.OTP_EXPIRY_KEY);
  }

  /**
   * Send OTP using Firebase Auth
   */
  async sendOTP(phoneNumber: string): Promise<FirebaseOTPResponse> {
    try {
      // Validate phone number
      if (!this.validatePhoneNumber(phoneNumber)) {
        return {
          success: false,
          error: 'Please enter a valid phone number (e.g., +1234567890)'
        };
      }

      const formattedPhone = this.formatPhoneNumber(phoneNumber);
      const { auth: fbAuth, error: authInitError } = getFirebaseAuth();
      if (!fbAuth) {
        return {
          success: false,
          error:
            Platform.OS === 'ios'
              ? authInitError || 'Firebase Phone Auth is not configured in this iOS build (GoogleService-Info.plist).'
              : authInitError || 'Firebase Phone Auth requires google-services.json in the native Android build.',
        };
      }

      // On Android emulators / dev builds where Play Integrity is unavailable, use Firebase's reCAPTCHA flow.
      if (__DEV__ && fbAuth.settings) {
        fbAuth.settings.forceRecaptchaFlowForTesting = true;
      }

      // Send OTP using Firebase Auth (project infliq-12e15)
      this.confirmation = await fbAuth.signInWithPhoneNumber(formattedPhone);
      
      // Store session data
      await this.storeOTPSession(formattedPhone);
      
      return {
        success: true,
        message: 'OTP sent successfully',
        confirmation: this.confirmation
      };
    } catch (error: any) {
      let errorMessage = 'Failed to send OTP';
      
      // Handle specific Firebase errors
      if (error.code === 'auth/invalid-phone-number') {
        errorMessage = 'Invalid phone number format';
      } else if (error.code === 'auth/too-many-requests') {
        errorMessage = 'Too many requests. Please try again later';
      } else if (error.code === 'auth/quota-exceeded') {
        errorMessage = 'SMS quota exceeded. Please try again later';
      } else if (error.message) {
        errorMessage = error.message;
      }
      
      return {
        success: false,
        error: errorMessage
      };
    }
  }

  /**
   * Verify OTP using Firebase Auth
   */
  async verifyOTP(otpCode: string): Promise<FirebaseOTPResponse> {
    try {
      // Check if session is valid
      const isValidSession = await this.isOTPSessionValid();
      if (!isValidSession) {
        return {
          success: false,
          error: 'OTP session expired. Please request a new OTP.'
        };
      }

      // Check if confirmation exists
      if (!this.confirmation) {
        return {
          success: false,
          error: 'No OTP sent. Please request a new OTP.'
        };
      }

      // Validate OTP format (6 digits)
      if (!/^\d{6}$/.test(otpCode)) {
        return {
          success: false,
          error: 'Please enter a valid 6-digit OTP code'
        };
      }

      // Verify OTP using Firebase Auth
      const result = await this.confirmation.confirm(otpCode);
      
      if (result.user) {
        const idToken = typeof result.user.getIdToken === 'function'
          ? await result.user.getIdToken()
          : undefined;
        // Clear session data
        await this.clearOTPSession();
        
        return {
          success: true,
          message: 'OTP verified successfully',
          idToken,
        };
      } else {
        return {
          success: false,
          error: 'Invalid OTP code'
        };
      }
    } catch (error: any) {
      let errorMessage = 'Invalid OTP code';
      
      // Handle specific Firebase errors
      if (error.code === 'auth/invalid-verification-code') {
        errorMessage = 'Invalid OTP code';
      } else if (error.code === 'auth/code-expired') {
        errorMessage = 'OTP code has expired. Please request a new one';
      } else if (error.code === 'auth/session-expired') {
        errorMessage = 'Session expired. Please request a new OTP';
      } else if (error.message) {
        errorMessage = error.message;
      }
      
      return {
        success: false,
        error: errorMessage
      };
    }
  }

  /**
   * Resend OTP
   */
  async resendOTP(): Promise<FirebaseOTPResponse> {
    try {
      // Get stored phone number
      const phoneNumber = await AsyncStorage.getItem(this.OTP_STORAGE_KEY);
      if (!phoneNumber) {
        return {
          success: false,
          error: 'Phone number not found. Please enter your phone number again.'
        };
      }

      // Send new OTP
      return this.sendOTP(phoneNumber);
    } catch (error: any) {
      return {
        success: false,
        error: error.message || 'Failed to resend OTP'
      };
    }
  }

  /**
   * Login with OTP (Firebase + Backend)
   */
  async loginWithOTP(phoneNumber: string, otpCode: string): Promise<FirebaseLoginResponse> {
    try {
      const formattedPhone = this.formatPhoneNumber(phoneNumber);
      
      // First verify OTP with Firebase
      const otpResult = await this.verifyOTP(otpCode);
      if (!otpResult.success) {
        return {
          success: false,
          error: otpResult.error
        };
      }

      // Then login with backend
      const response = await authAPI.loginWithOTP(formattedPhone, otpCode);
      
      if (response.success && response.accessToken) {
        // Store auth token
        await AsyncStorage.setItem('auth_token', response.accessToken);
        
        return {
          success: true,
          token: response.accessToken,
          user: response.user
        };
      } else {
        return {
          success: false,
          error: response.error || 'Login failed'
        };
      }
    } catch (error: any) {
      return {
        success: false,
        error: error.message || 'Network error. Please try again.'
      };
    }
  }

  /**
   * Register with OTP (Firebase + Backend)
   */
  async registerWithOTP(userData: {
    username: string;
    email: string;
    password: string;
    name: string;
    phoneNumber: string;
    otpCode: string;
  }): Promise<FirebaseRegisterResponse> {
    try {
      const formattedPhone = this.formatPhoneNumber(userData.phoneNumber);
      
      // First verify OTP with Firebase
      const otpResult = await this.verifyOTP(userData.otpCode);
      if (!otpResult.success) {
        return {
          success: false,
          error: otpResult.error
        };
      }

      // Then register with backend
      const response = await authAPI.registerWithOTP({
        ...userData,
        phoneNumber: formattedPhone
      });
      
      if (response.success && response.accessToken) {
        // Store auth token
        await AsyncStorage.setItem('auth_token', response.accessToken);
        
        return {
          success: true,
          token: response.accessToken,
          user: response.user
        };
      } else {
        return {
          success: false,
          error: response.error || 'Registration failed'
        };
      }
    } catch (error: any) {
      return {
        success: false,
        error: error.message || 'Network error. Please try again.'
      };
    }
  }

  /**
   * Get stored phone number
   */
  async getStoredPhoneNumber(): Promise<string | null> {
    try {
      return await AsyncStorage.getItem(this.OTP_STORAGE_KEY);
    } catch {
      return null;
    }
  }

  /**
   * Check if OTP session exists
   */
  async hasOTPSession(): Promise<boolean> {
    try {
      const phoneNumber = await AsyncStorage.getItem(this.OTP_STORAGE_KEY);
      const isValid = await this.isOTPSessionValid();
      return !!(phoneNumber && isValid);
    } catch {
      return false;
    }
  }

  /**
   * Clear all OTP data
   */
  async clearAllOTPData(): Promise<void> {
    await this.clearOTPSession();
    this.confirmation = null;
  }

  /**
   * Sign out from Firebase
   */
  async signOut(): Promise<void> {
    try {
      const { auth: fbAuth } = getFirebaseAuth();
      if (fbAuth && typeof fbAuth.signOut === 'function') {
        await fbAuth.signOut();
      }
      await this.clearAllOTPData();
    } catch (error) {
      console.error('Firebase sign out error:', error);
    }
  }
}

// Export singleton instance
export const firebaseOTPService = FirebaseOTPService.getInstance();
