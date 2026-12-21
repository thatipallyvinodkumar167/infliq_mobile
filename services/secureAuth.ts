/**
 * Secure Authentication Service
 * Enhanced authentication with MFA, device binding, risk scoring
 */

import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';
import * as LocalAuthentication from 'expo-local-authentication';
import DeviceSecurityService from './deviceSecurity';
import EncryptionService from './encryption';
import { authAPI } from './api';

export interface AuthSession {
  userId: string;
  deviceId: string;
  sessionToken: string;
  refreshToken: string;
  expiresAt: number;
  createdAt: number;
  lastActivity: number;
  deviceFingerprint: string;
  riskScore: number;
  ipAddress?: string;
  location?: {
    latitude: number;
    longitude: number;
    city?: string;
    country?: string;
  };
}

export interface MFAConfig {
  enabled: boolean;
  methods: ('otp' | 'biometric' | 'totp')[];
  lastVerified: number;
  backupCodes: string[];
}

export interface LoginAttempt {
  timestamp: number;
  success: boolean;
  deviceId: string;
  ipAddress?: string;
  riskScore: number;
  failureReason?: string;
}

class SecureAuthService {
  private static instance: SecureAuthService;
  private currentSession: AuthSession | null = null;
  private mfaConfig: MFAConfig | null = null;
  private loginAttempts: LoginAttempt[] = [];
  private readonly MAX_LOGIN_ATTEMPTS = 5;
  private readonly LOCKOUT_DURATION = 15 * 60 * 1000; // 15 minutes

  private constructor() {}

  public static getInstance(): SecureAuthService {
    if (!SecureAuthService.instance) {
      SecureAuthService.instance = new SecureAuthService();
    }
    return SecureAuthService.instance;
  }

  /**
   * Initialize secure authentication
   */
  async initialize(): Promise<void> {
    try {
      await this.loadSession();
      await this.loadMFAConfig();
      await this.loadLoginAttempts();
      console.log('[SecureAuth] Service initialized');
    } catch (error) {
      console.error('[SecureAuth] Initialization error:', error);
    }
  }

  /**
   * Secure login with enhanced security checks
   */
  async secureLogin(
    email: string, 
    password: string,
    ipAddress?: string,
    location?: { latitude: number; longitude: number }
  ): Promise<{ success: boolean; session?: AuthSession; requiresMFA?: boolean; error?: string }> {
    try {
      // Check if account is locked
      if (this.isAccountLocked()) {
        return {
          success: false,
          error: 'Account temporarily locked due to multiple failed attempts. Please try again later.',
        };
      }

      // Get device security status
      const securityStatus = await DeviceSecurityService.checkSecurityStatus();
      const riskScore = securityStatus.riskScore;

      // Block login if device is too risky
      if (riskScore > 80) {
        this.logLoginAttempt(false, riskScore, 'High risk device');
        return {
          success: false,
          error: 'Login blocked due to security concerns. Please use a secure device.',
        };
      }

      // Get device ID
      const deviceId = await DeviceSecurityService.generateDeviceId();
      const deviceName = DeviceSecurityService.getDeviceName();

      // Attempt login
      const response = await authAPI.login(email, password, deviceId, deviceName);

      if (!response.accessToken || !response.user) {
        this.logLoginAttempt(false, riskScore, 'Invalid credentials');
        return {
          success: false,
          error: 'Invalid email or password',
        };
      }

      // Create session
      const session = await this.createSession(
        response.user.id,
        deviceId,
        response.accessToken,
        response.refreshToken || '',
        riskScore,
        ipAddress,
        location
      );

      // Check if MFA is required
      const requiresMFA = this.mfaConfig?.enabled && riskScore > 30;

      if (requiresMFA) {
        // Store pending session
        await SecureStore.setItemAsync('pending_session', JSON.stringify(session));
        return {
          success: false,
          requiresMFA: true,
        };
      }

      // Log successful attempt
      this.logLoginAttempt(true, riskScore);

      // Save session
      await this.saveSession(session);
      this.currentSession = session;

      return {
        success: true,
        session,
      };
    } catch (error: any) {
      console.error('[SecureAuth] Login error:', error);
      this.logLoginAttempt(false, 100, error.message);
      return {
        success: false,
        error: error.message || 'Login failed',
      };
    }
  }

  /**
   * Verify MFA and complete login
   */
  async verifyMFA(code: string, method: 'otp' | 'biometric' | 'totp'): Promise<{ success: boolean; session?: AuthSession; error?: string }> {
    try {
      // Get pending session
      const pendingSessionJson = await SecureStore.getItemAsync('pending_session');
      if (!pendingSessionJson) {
        return {
          success: false,
          error: 'No pending session found',
        };
      }

      const pendingSession: AuthSession = JSON.parse(pendingSessionJson);

      // Verify MFA based on method
      let verified = false;

      if (method === 'biometric') {
        verified = await this.verifyBiometric();
      } else if (method === 'otp') {
        verified = await this.verifyOTP(code);
      } else if (method === 'totp') {
        verified = await this.verifyTOTP(code);
      }

      if (!verified) {
        return {
          success: false,
          error: 'MFA verification failed',
        };
      }

      // Update MFA config
      if (this.mfaConfig) {
        this.mfaConfig.lastVerified = Date.now();
        await this.saveMFAConfig();
      }

      // Clear pending session
      await SecureStore.deleteItemAsync('pending_session');

      // Save and return session
      await this.saveSession(pendingSession);
      this.currentSession = pendingSession;

      return {
        success: true,
        session: pendingSession,
      };
    } catch (error: any) {
      console.error('[SecureAuth] MFA verification error:', error);
      return {
        success: false,
        error: error.message || 'MFA verification failed',
      };
    }
  }

  /**
   * Verify biometric authentication
   */
  private async verifyBiometric(): Promise<boolean> {
    try {
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      if (!hasHardware) {
        return false;
      }

      const isEnrolled = await LocalAuthentication.isEnrolledAsync();
      if (!isEnrolled) {
        return false;
      }

      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Verify your identity',
        fallbackLabel: 'Use passcode',
      });

      return result.success;
    } catch (error) {
      console.error('[SecureAuth] Biometric verification error:', error);
      return false;
    }
  }

  /**
   * Verify OTP
   */
  // No server-side verification exists for this factor, so it fails closed rather than accepting any code.
  private async verifyOTP(_code: string): Promise<boolean> {
    try {
      return false;
    } catch (error) {
      console.error('[SecureAuth] OTP verification error:', error);
      return false;
    }
  }

  /**
   * Verify TOTP (Time-based One-Time Password)
   */
  // No TOTP implementation exists yet, so this factor fails closed rather than accepting any code.
  private async verifyTOTP(_code: string): Promise<boolean> {
    try {
      return false;
    } catch (error) {
      console.error('[SecureAuth] TOTP verification error:', error);
      return false;
    }
  }

  /**
   * Create authentication session
   */
  private async createSession(
    userId: string,
    deviceId: string,
    sessionToken: string,
    refreshToken: string,
    riskScore: number,
    ipAddress?: string,
    location?: { latitude: number; longitude: number }
  ): Promise<AuthSession> {
    const now = Date.now();
    const expiresIn = 24 * 60 * 60 * 1000; // 24 hours

    // Generate device fingerprint
    const fingerprint = await DeviceSecurityService.getDeviceFingerprint();

    return {
      userId,
      deviceId,
      sessionToken,
      refreshToken,
      expiresAt: now + expiresIn,
      createdAt: now,
      lastActivity: now,
      deviceFingerprint: fingerprint.deviceHash,
      riskScore,
      ipAddress,
      location,
    };
  }

  /**
   * Validate current session
   */
  async validateSession(): Promise<boolean> {
    try {
      if (!this.currentSession) {
        return false;
      }

      const now = Date.now();

      // Check if session expired
      if (now > this.currentSession.expiresAt) {
        await this.logout();
        return false;
      }

      // Check if device fingerprint changed (potential session hijacking)
      const currentFingerprint = await DeviceSecurityService.getDeviceFingerprint();
      if (currentFingerprint.deviceHash !== this.currentSession.deviceFingerprint) {
        console.warn('[SecureAuth] Device fingerprint mismatch - potential session hijacking');
        await this.logout();
        return false;
      }

      // Update last activity
      this.currentSession.lastActivity = now;
      await this.saveSession(this.currentSession);

      return true;
    } catch (error) {
      console.error('[SecureAuth] Session validation error:', error);
      return false;
    }
  }

  /**
   * Refresh session token
   */
  async refreshSession(): Promise<boolean> {
    try {
      if (!this.currentSession) {
        return false;
      }

      // In production, call refresh token API
      // For now, extend session
      const now = Date.now();
      this.currentSession.expiresAt = now + (24 * 60 * 60 * 1000);
      this.currentSession.lastActivity = now;

      await this.saveSession(this.currentSession);
      return true;
    } catch (error) {
      console.error('[SecureAuth] Refresh session error:', error);
      return false;
    }
  }

  /**
   * Logout and clear session
   */
  async logout(): Promise<void> {
    try {
      // Clear tokens
      await SecureStore.deleteItemAsync('auth_session');
      await SecureStore.deleteItemAsync('pending_session');
      
      // Clear encryption keys
      await EncryptionService.clearAllKeys();

      // Clear session
      this.currentSession = null;

      console.log('[SecureAuth] Logged out successfully');
    } catch (error) {
      console.error('[SecureAuth] Logout error:', error);
    }
  }

  /**
   * Enable MFA
   */
  async enableMFA(methods: ('otp' | 'biometric' | 'totp')[]): Promise<{ success: boolean; backupCodes?: string[] }> {
    try {
      // Generate backup codes
      const backupCodes = await this.generateBackupCodes(10);

      this.mfaConfig = {
        enabled: true,
        methods,
        lastVerified: Date.now(),
        backupCodes,
      };

      await this.saveMFAConfig();

      return {
        success: true,
        backupCodes,
      };
    } catch (error) {
      console.error('[SecureAuth] Enable MFA error:', error);
      return { success: false };
    }
  }

  /**
   * Disable MFA
   */
  async disableMFA(): Promise<void> {
    try {
      this.mfaConfig = {
        enabled: false,
        methods: [],
        lastVerified: 0,
        backupCodes: [],
      };

      await this.saveMFAConfig();
    } catch (error) {
      console.error('[SecureAuth] Disable MFA error:', error);
    }
  }

  /**
   * Generate backup codes
   */
  private async generateBackupCodes(count: number): Promise<string[]> {
    const codes: string[] = [];
    
    for (let i = 0; i < count; i++) {
      const randomBytes = await Crypto.getRandomBytesAsync(4);
      const code = Array.from(randomBytes)
        .map(b => b.toString(16).padStart(2, '0'))
        .join('')
        .toUpperCase();
      codes.push(code);
    }

    return codes;
  }

  /**
   * Check if account is locked
   */
  private isAccountLocked(): boolean {
    const recentAttempts = this.loginAttempts.filter(
      attempt => Date.now() - attempt.timestamp < this.LOCKOUT_DURATION
    );

    const failedAttempts = recentAttempts.filter(attempt => !attempt.success);
    return failedAttempts.length >= this.MAX_LOGIN_ATTEMPTS;
  }

  /**
   * Log login attempt
   */
  private logLoginAttempt(success: boolean, riskScore: number, failureReason?: string): void {
    const attempt: LoginAttempt = {
      timestamp: Date.now(),
      success,
      deviceId: DeviceSecurityService.getDeviceId() || 'unknown',
      riskScore,
      failureReason,
    };

    this.loginAttempts.push(attempt);

    // Keep only recent attempts
    const cutoff = Date.now() - (24 * 60 * 60 * 1000); // 24 hours
    this.loginAttempts = this.loginAttempts.filter(a => a.timestamp > cutoff);

    this.saveLoginAttempts();
  }

  /**
   * Save session to secure storage
   */
  private async saveSession(session: AuthSession): Promise<void> {
    try {
      const encrypted = await EncryptionService.encrypt(JSON.stringify(session));
      await SecureStore.setItemAsync('auth_session', JSON.stringify(encrypted));
    } catch (error) {
      console.error('[SecureAuth] Save session error:', error);
    }
  }

  /**
   * Load session from secure storage
   */
  private async loadSession(): Promise<void> {
    try {
      const encryptedJson = await SecureStore.getItemAsync('auth_session');
      if (encryptedJson) {
        const encrypted = JSON.parse(encryptedJson);
        const decrypted = await EncryptionService.decrypt(encrypted);
        this.currentSession = JSON.parse(decrypted);
      }
    } catch (error) {
      console.error('[SecureAuth] Load session error:', error);
    }
  }

  /**
   * Save MFA config
   */
  private async saveMFAConfig(): Promise<void> {
    try {
      if (this.mfaConfig) {
        const encrypted = await EncryptionService.encrypt(JSON.stringify(this.mfaConfig));
        await SecureStore.setItemAsync('mfa_config', JSON.stringify(encrypted));
      }
    } catch (error) {
      console.error('[SecureAuth] Save MFA config error:', error);
    }
  }

  /**
   * Load MFA config
   */
  private async loadMFAConfig(): Promise<void> {
    try {
      const encryptedJson = await SecureStore.getItemAsync('mfa_config');
      if (encryptedJson) {
        const encrypted = JSON.parse(encryptedJson);
        const decrypted = await EncryptionService.decrypt(encrypted);
        this.mfaConfig = JSON.parse(decrypted);
      }
    } catch (error) {
      console.error('[SecureAuth] Load MFA config error:', error);
    }
  }

  /**
   * Save login attempts
   */
  private async saveLoginAttempts(): Promise<void> {
    try {
      await SecureStore.setItemAsync('login_attempts', JSON.stringify(this.loginAttempts));
    } catch (error) {
      console.error('[SecureAuth] Save login attempts error:', error);
    }
  }

  /**
   * Load login attempts
   */
  private async loadLoginAttempts(): Promise<void> {
    try {
      const attemptsJson = await SecureStore.getItemAsync('login_attempts');
      if (attemptsJson) {
        this.loginAttempts = JSON.parse(attemptsJson);
      }
    } catch (error) {
      console.error('[SecureAuth] Load login attempts error:', error);
    }
  }

  /**
   * Get current session
   */
  getSession(): AuthSession | null {
    return this.currentSession;
  }

  /**
   * Get MFA config
   */
  getMFAConfig(): MFAConfig | null {
    return this.mfaConfig;
  }

  /**
   * Get login attempts
   */
  getLoginAttempts(): LoginAttempt[] {
    return this.loginAttempts;
  }
}

export default SecureAuthService.getInstance();

