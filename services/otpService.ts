import AsyncStorage from '@react-native-async-storage/async-storage';
import { authAPI } from './api';
import { firebaseOTPService } from './firebaseOTPService';

export interface OTPResponse {
  success: boolean;
  message?: string;
  error?: string;
}

export interface LoginResponse {
  success: boolean;
  token?: string;
  user?: any;
  error?: string;
}

export interface RegisterResponse {
  success: boolean;
  token?: string;
  user?: any;
  error?: string;
}

export class OTPService {
  private static instance: OTPService;
  private readonly OTP_STORAGE_KEY = 'infliq_otp_phone';
  private readonly OTP_EXPIRY_KEY = 'infliq_otp_expiry';

  static getInstance(): OTPService {
    if (!OTPService.instance) {
      OTPService.instance = new OTPService();
    }
    return OTPService.instance;
  }

  /**
   * Format phone number to international format
   */
  private formatPhoneNumber(phoneNumber: string): string {
    // Remove all non-digit characters
    const cleaned = phoneNumber.replace(/\D/g, '');
    
    // Add + if not present
    if (!phoneNumber.startsWith('+')) {
      return `+${cleaned}`;
    }
    
    return phoneNumber;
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
   * Send OTP to phone number
   */
  async sendOTP(phoneNumber: string): Promise<OTPResponse> {
    try {
      // Validate phone number
      if (!this.validatePhoneNumber(phoneNumber)) {
        return {
          success: false,
          error: 'Please enter a valid phone number (e.g., +1234567890)'
        };
      }

      const formattedPhone = this.formatPhoneNumber(phoneNumber);
      
      // Use Firebase OTP service (primary)
      const firebaseResponse = await firebaseOTPService.sendOTP(formattedPhone);
      
      if (firebaseResponse.success) {
        // Store session data
        await this.storeOTPSession(formattedPhone);
        
        return {
          success: true,
          message: firebaseResponse.message || 'OTP sent successfully'
        };
      } else {
        // Fallback to backend API if Firebase fails
        const backendResponse = await authAPI.sendOTP(formattedPhone);
        
        if (backendResponse.success) {
          await this.storeOTPSession(formattedPhone);
          return {
            success: true,
            message: backendResponse.message || 'OTP sent successfully'
          };
        } else {
          return {
            success: false,
            error: backendResponse.error || firebaseResponse.error || 'Failed to send OTP'
          };
        }
      }
    } catch (error: any) {
      return {
        success: false,
        error: error.message || 'Network error. Please try again.'
      };
    }
  }

  /**
   * Verify OTP code
   */
  async verifyOTP(otpCode: string): Promise<OTPResponse> {
    try {
      // Check if session is valid
      const isValidSession = await this.isOTPSessionValid();
      if (!isValidSession) {
        return {
          success: false,
          error: 'OTP session expired. Please request a new OTP.'
        };
      }

      // Get stored phone number
      const phoneNumber = await AsyncStorage.getItem(this.OTP_STORAGE_KEY);
      if (!phoneNumber) {
        return {
          success: false,
          error: 'Phone number not found. Please request a new OTP.'
        };
      }

      // Validate OTP format (6 digits)
      if (!/^\d{6}$/.test(otpCode)) {
        return {
          success: false,
          error: 'Please enter a valid 6-digit OTP code'
        };
      }

      // Use Firebase OTP service (primary)
      const firebaseResponse = await firebaseOTPService.verifyOTP(otpCode);
      
      if (firebaseResponse.success) {
        // Clear session data
        await this.clearOTPSession();
        
        return {
          success: true,
          message: firebaseResponse.message || 'OTP verified successfully'
        };
      } else {
        // Fallback to backend API if Firebase fails
        const backendResponse = await authAPI.verifyOTP(phoneNumber, otpCode);
        
        if (backendResponse.success) {
          await this.clearOTPSession();
          return {
            success: true,
            message: backendResponse.message || 'OTP verified successfully'
          };
        } else {
          return {
            success: false,
            error: backendResponse.error || firebaseResponse.error || 'Invalid OTP code'
          };
        }
      }
    } catch (error: any) {
      return {
        success: false,
        error: error.message || 'Network error. Please try again.'
      };
    }
  }

  /**
   * Resend OTP
   */
  async resendOTP(): Promise<OTPResponse> {
    try {
      // Get stored phone number
      const phoneNumber = await AsyncStorage.getItem(this.OTP_STORAGE_KEY);
      if (!phoneNumber) {
        return {
          success: false,
          error: 'Phone number not found. Please enter your phone number again.'
        };
      }

      // Use Firebase OTP service (primary)
      const firebaseResponse = await firebaseOTPService.resendOTP();
      
      if (firebaseResponse.success) {
        // Update session expiry
        await this.storeOTPSession(phoneNumber);
        
        return {
          success: true,
          message: firebaseResponse.message || 'OTP resent successfully'
        };
      } else {
        // Fallback to backend API if Firebase fails
        const backendResponse = await authAPI.resendOTP(phoneNumber);
        
        if (backendResponse.success) {
          await this.storeOTPSession(phoneNumber);
          return {
            success: true,
            message: backendResponse.message || 'OTP resent successfully'
          };
        } else {
          return {
            success: false,
            error: backendResponse.error || firebaseResponse.error || 'Failed to resend OTP'
          };
        }
      }
    } catch (error: any) {
      return {
        success: false,
        error: error.message || 'Network error. Please try again.'
      };
    }
  }

  /**
   * Login with OTP
   */
  async loginWithOTP(phoneNumber: string, otpCode: string): Promise<LoginResponse> {
    try {
      const formattedPhone = this.formatPhoneNumber(phoneNumber);
      
      // Use Firebase OTP service (primary)
      const firebaseResponse = await firebaseOTPService.loginWithOTP(formattedPhone, otpCode);
      
      if (firebaseResponse.success && firebaseResponse.token) {
        return {
          success: true,
          token: firebaseResponse.token,
          user: firebaseResponse.user
        };
      } else {
        // Fallback to backend API if Firebase fails
        const backendResponse = await authAPI.loginWithOTP(formattedPhone, otpCode);
        
        if (backendResponse.success && backendResponse.accessToken) {
          await AsyncStorage.setItem('auth_token', backendResponse.accessToken);
          return {
            success: true,
            token: backendResponse.accessToken,
            user: backendResponse.user
          };
        } else {
          return {
            success: false,
            error: backendResponse.error || firebaseResponse.error || 'Login failed'
          };
        }
      }
    } catch (error: any) {
      return {
        success: false,
        error: error.message || 'Network error. Please try again.'
      };
    }
  }

  /**
   * Register with OTP
   */
  async registerWithOTP(userData: {
    username: string;
    email: string;
    password: string;
    name: string;
    phoneNumber: string;
    otpCode: string;
  }): Promise<RegisterResponse> {
    try {
      const formattedPhone = this.formatPhoneNumber(userData.phoneNumber);
      
      // Use Firebase OTP service (primary)
      const firebaseResponse = await firebaseOTPService.registerWithOTP({
        ...userData,
        phoneNumber: formattedPhone
      });
      
      if (firebaseResponse.success && firebaseResponse.token) {
        return {
          success: true,
          token: firebaseResponse.token,
          user: firebaseResponse.user
        };
      } else {
        // Fallback to backend API if Firebase fails
        const backendResponse = await authAPI.registerWithOTP({
          ...userData,
          phoneNumber: formattedPhone
        });
        
        if (backendResponse.success && backendResponse.accessToken) {
          await AsyncStorage.setItem('auth_token', backendResponse.accessToken);
          return {
            success: true,
            token: backendResponse.accessToken,
            user: backendResponse.user
          };
        } else {
          return {
            success: false,
            error: backendResponse.error || firebaseResponse.error || 'Registration failed'
          };
        }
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
  }
}

// Export singleton instance
export const otpService = OTPService.getInstance();
