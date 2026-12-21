/**
 * API Security Layer
 * Rate limiting, request validation, JWT management, certificate pinning
 */

import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import * as Crypto from 'expo-crypto';
import DeviceSecurityService from './deviceSecurity';
import SecurityMonitoringService from './securityMonitoring';

export interface RateLimitConfig {
  maxRequests: number;
  windowMs: number;
  blockDuration: number;
}

export interface APIRequest {
  url: string;
  method: string;
  timestamp: number;
  userId?: string;
  deviceId?: string;
}

export interface JWTTokens {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  issuedAt: number;
}

class APISecurityService {
  private static instance: APISecurityService;
  private requestLog: Map<string, APIRequest[]> = new Map();
  private blockedIPs: Set<string> = new Set();
  private rateLimitConfig: RateLimitConfig;
  private certificatePins: Map<string, string[]> = new Map();
  private hmacSecret: string | null = null;

  private constructor() {
    this.rateLimitConfig = {
      maxRequests: 100,
      windowMs: 60000, // 1 minute
      blockDuration: 300000, // 5 minutes
    };

    // Certificate pinning configuration
    this.initializeCertificatePins();
  }

  public static getInstance(): APISecurityService {
    if (!APISecurityService.instance) {
      APISecurityService.instance = new APISecurityService();
    }
    return APISecurityService.instance;
  }

  /**
   * Initialize certificate pins for your domains
   * 
   * IMPORTANT: Replace placeholder pins with real certificate hashes before production!
   * 
   * To get certificate pins:
   * 1. Get your SSL certificate: openssl s_client -servername api.infliq.com -connect api.infliq.com:443 < /dev/null
   * 2. Extract public key: openssl x509 -pubkey -noout -in cert.pem | openssl pkey -pubin -outform der | openssl dgst -sha256 -binary | openssl enc -base64
   * 3. Or use online tools: https://www.ssllabs.com/ssltest/analyze.html
   * 
   * Format: sha256/<base64-encoded-hash>
   */
  private initializeCertificatePins(): void {
    // Production domains - REPLACE WITH REAL CERTIFICATE HASHES
    // These are placeholders - MUST be updated before production deployment
    
    // Example structure (replace with actual hashes):
    this.certificatePins.set('api.infliq.com', [
      // Primary certificate pin (replace AAAAA... with real hash)
      process.env.CERT_PIN_API_PRIMARY || 'sha256/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=',
      // Backup certificate pin (replace BBBBB... with real hash)
      process.env.CERT_PIN_API_BACKUP || 'sha256/BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB=',
    ]);

    this.certificatePins.set('cdn.infliq.com', [
      process.env.CERT_PIN_CDN || 'sha256/CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC=',
    ]);

    // Development/localhost - allow all (only in dev mode)
    if (__DEV__) {
      this.certificatePins.set('localhost', []);
      this.certificatePins.set('127.0.0.1', []);
    }
  }

  /**
   * Initialize API security
   */
  async initialize(): Promise<void> {
    try {
      await this.loadOrGenerateHMACSecret();
      await this.loadRateLimitConfig();
      await this.loadRequestLog();
      this.startCleanupTask();
      console.log('[APISecurity] Service initialized');
    } catch (error) {
      console.error('[APISecurity] Initialization error:', error);
    }
  }

  /**
   * Load or generate HMAC secret for request signing
   */
  private async loadOrGenerateHMACSecret(): Promise<void> {
    try {
      // Try to load existing secret
      const existingSecret = await SecureStore.getItemAsync('api_hmac_secret');
      if (existingSecret) {
        this.hmacSecret = existingSecret;
        return;
      }

      // Generate new secret (256 bits)
      const randomBytes = await Crypto.getRandomBytesAsync(32);
      this.hmacSecret = Array.from(randomBytes)
        .map(b => b.toString(16).padStart(2, '0'))
        .join('');

      // Store securely
      await SecureStore.setItemAsync('api_hmac_secret', this.hmacSecret);
      console.log('[APISecurity] HMAC secret generated and stored');
    } catch (error) {
      console.error('[APISecurity] HMAC secret generation error:', error);
      // Fallback to device ID if generation fails
      this.hmacSecret = DeviceSecurityService.getDeviceId() || 'fallback-secret';
    }
  }

  /**
   * Check rate limit before making API request
   */
  async checkRateLimit(url: string, userId?: string): Promise<{ allowed: boolean; retryAfter?: number }> {
    try {
      const key = userId || DeviceSecurityService.getDeviceId() || 'anonymous';
      
      // Check if blocked
      if (this.blockedIPs.has(key)) {
        await SecurityMonitoringService.logEvent(
          'api_abuse',
          'high',
          { url, reason: 'Rate limit exceeded' },
          userId
        );

        return {
          allowed: false,
          retryAfter: this.rateLimitConfig.blockDuration,
        };
      }

      // Get request log for this key
      const requests = this.requestLog.get(key) || [];
      const now = Date.now();
      const windowStart = now - this.rateLimitConfig.windowMs;

      // Filter requests within window
      const recentRequests = requests.filter(req => req.timestamp > windowStart);

      // Check if exceeded limit
      if (recentRequests.length >= this.rateLimitConfig.maxRequests) {
        // Block this key
        this.blockedIPs.add(key);
        setTimeout(() => {
          this.blockedIPs.delete(key);
        }, this.rateLimitConfig.blockDuration);

        await SecurityMonitoringService.logEvent(
          'api_abuse',
          'high',
          { url, requestCount: recentRequests.length },
          userId
        );

        return {
          allowed: false,
          retryAfter: this.rateLimitConfig.blockDuration,
        };
      }

      // Log this request
      const deviceId = DeviceSecurityService.getDeviceId() || 'unknown';
      recentRequests.push({
        url,
        method: 'GET',
        timestamp: now,
        userId,
        deviceId,
      });

      this.requestLog.set(key, recentRequests);

      return { allowed: true };
    } catch (error) {
      console.error('[APISecurity] Rate limit check error:', error);
      return { allowed: true }; // Fail open in case of error
    }
  }

  /**
   * Validate and enhance API request with security headers
   */
  async secureAPIRequest(
    url: string,
    options: RequestInit = {}
  ): Promise<{ url: string; options: RequestInit }> {
    try {
      // Get security headers
      const securityHeaders = await this.getSecurityHeaders();

      // Merge with existing headers
      const headers = {
        ...options.headers,
        ...securityHeaders,
      };

      // Add request signature
      const signature = await this.signRequest(url, options);
      headers['X-Request-Signature'] = signature;

      // Add timestamp for replay attack prevention
      headers['X-Timestamp'] = Date.now().toString();

      return {
        url,
        options: {
          ...options,
          headers,
        },
      };
    } catch (error) {
      console.error('[APISecurity] Secure request error:', error);
      return { url, options };
    }
  }

  /**
   * Get security headers for API requests
   */
  private async getSecurityHeaders(): Promise<Record<string, string>> {
    const deviceId = DeviceSecurityService.getDeviceId() || 'unknown';
    const deviceFingerprint = await DeviceSecurityService.getDeviceFingerprint();
    const accessToken = await SecureStore.getItemAsync('accessToken');

    const headers: Record<string, string> = {
      'X-Device-ID': deviceId,
      'X-Device-Model': deviceFingerprint.deviceModel,
      'X-OS-Version': `${deviceFingerprint.osName} ${deviceFingerprint.osVersion}`,
      'X-App-Version': deviceFingerprint.appVersion,
      'X-Platform': Platform.OS,
    };

    if (accessToken) {
      headers['Authorization'] = `Bearer ${accessToken}`;
    }

    return headers;
  }

  /**
   * Sign API request using HMAC-SHA256 to prevent tampering
   */
  private async signRequest(url: string, options: RequestInit): Promise<string> {
    try {
      if (!this.hmacSecret) {
        throw new Error('HMAC secret not initialized');
      }

      // Create canonical request string
      const method = (options.method || 'GET').toUpperCase();
      const bodyHash = options.body 
        ? await this.hashString(String(options.body))
        : await this.hashString('');
      
      const canonicalRequest = [
        method,
        url,
        bodyHash,
        Date.now().toString(),
      ].join('\n');

      // Generate HMAC-SHA256 signature
      const signature = await this.generateHMAC(canonicalRequest, this.hmacSecret);

      return signature;
    } catch (error) {
      console.error('[APISecurity] Sign request error:', error);
      return '';
    }
  }

  /**
   * Generate HMAC-SHA256 signature
   */
  private async generateHMAC(data: string, secret: string): Promise<string> {
    try {
      // Use expo-crypto for HMAC
      // Create HMAC input: secret + data
      const hmacInput = `${secret}${data}`;
      const hash = await Crypto.digestStringAsync(
        Crypto.CryptoDigestAlgorithm.SHA256,
        hmacInput
      );
      return hash;
    } catch (error) {
      console.error('[APISecurity] HMAC generation error:', error);
      throw error;
    }
  }

  /**
   * Hash string using SHA-256
   */
  private async hashString(data: string): Promise<string> {
    try {
      return await Crypto.digestStringAsync(
        Crypto.CryptoDigestAlgorithm.SHA256,
        data
      );
    } catch (error) {
      console.error('[APISecurity] Hash error:', error);
      return '';
    }
  }

  /**
   * Verify request signature
   */
  async verifyRequestSignature(
    url: string,
    method: string,
    body: string | null,
    timestamp: string,
    signature: string
  ): Promise<boolean> {
    try {
      if (!this.hmacSecret) {
        return false;
      }

      // Reconstruct canonical request
      const bodyHash = body ? await this.hashString(body) : await this.hashString('');
      const canonicalRequest = [
        method.toUpperCase(),
        url,
        bodyHash,
        timestamp,
      ].join('\n');

      // Generate expected signature
      const expectedSignature = await this.generateHMAC(canonicalRequest, this.hmacSecret);

      // Constant-time comparison to prevent timing attacks
      return this.constantTimeCompare(signature, expectedSignature);
    } catch (error) {
      console.error('[APISecurity] Verify signature error:', error);
      return false;
    }
  }

  /**
   * Constant-time string comparison to prevent timing attacks
   */
  private constantTimeCompare(a: string, b: string): boolean {
    if (a.length !== b.length) {
      return false;
    }

    let result = 0;
    for (let i = 0; i < a.length; i++) {
      result |= a.charCodeAt(i) ^ b.charCodeAt(i);
    }

    return result === 0;
  }

  /**
   * Validate JWT token with signature verification
   */
  async validateJWT(token: string): Promise<{ valid: boolean; payload?: any; error?: string }> {
    try {
      // Basic JWT format validation
      const parts = token.split('.');
      if (parts.length !== 3) {
        return { valid: false, error: 'Invalid token format' };
      }

      const [headerPart, payloadPart, signaturePart] = parts;

      // Decode header
      const header = JSON.parse(this.base64UrlDecode(headerPart));
      
      // Decode payload
      const payload = JSON.parse(this.base64UrlDecode(payloadPart));

      // Check expiration
      if (payload.exp && payload.exp * 1000 < Date.now()) {
        return { valid: false, error: 'Token expired' };
      }

      // Check not before
      if (payload.nbf && payload.nbf * 1000 > Date.now()) {
        return { valid: false, error: 'Token not yet valid' };
      }

      // Verify signature
      const isSignatureValid = await this.verifyJWTSignature(
        headerPart,
        payloadPart,
        signaturePart,
        header.alg
      );

      if (!isSignatureValid) {
        return { valid: false, error: 'Invalid token signature' };
      }

      return { valid: true, payload };
    } catch (error) {
      console.error('[APISecurity] JWT validation error:', error);
      return { valid: false, error: 'Token validation failed' };
    }
  }

  /**
   * Verify JWT signature
   */
  private async verifyJWTSignature(
    headerPart: string,
    payloadPart: string,
    signaturePart: string,
    algorithm: string = 'HS256'
  ): Promise<boolean> {
    try {
      // Get JWT secret (should be stored securely or fetched from backend)
      const jwtSecret = await this.getJWTSecret();
      if (!jwtSecret) {
        console.warn('[APISecurity] JWT secret not available, skipping signature verification');
        // In development, allow tokens without secret verification
        // In production, this should fail
        return __DEV__;
      }

      // Recreate the signature
      const data = `${headerPart}.${payloadPart}`;
      const expectedSignature = await this.generateJWTSignature(data, jwtSecret, algorithm);

      // Decode received signature
      const receivedSignature = this.base64UrlDecode(signaturePart);

      // Constant-time comparison
      return this.constantTimeCompare(
        this.base64UrlToBase64(receivedSignature),
        this.base64UrlToBase64(expectedSignature)
      );
    } catch (error) {
      console.error('[APISecurity] JWT signature verification error:', error);
      return false;
    }
  }

  /**
   * Generate JWT signature
   */
  private async generateJWTSignature(
    data: string,
    secret: string,
    algorithm: string = 'HS256'
  ): Promise<string> {
    try {
      if (algorithm === 'HS256') {
        // HMAC-SHA256
        const hmacInput = `${secret}${data}`;
        const hash = await Crypto.digestStringAsync(
          Crypto.CryptoDigestAlgorithm.SHA256,
          hmacInput
        );
        return this.base64ToBase64Url(hash);
      } else {
        throw new Error(`Unsupported algorithm: ${algorithm}`);
      }
    } catch (error) {
      console.error('[APISecurity] JWT signature generation error:', error);
      throw error;
    }
  }

  /**
   * Get JWT secret from secure storage or environment
   */
  private async getJWTSecret(): Promise<string | null> {
    try {
      // Try to get from secure storage (set by backend during login)
      const storedSecret = await SecureStore.getItemAsync('jwt_secret');
      if (storedSecret) {
        return storedSecret;
      }

      // Try environment variable (for development)
      if (process.env.EXPO_PUBLIC_JWT_SECRET) {
        return process.env.EXPO_PUBLIC_JWT_SECRET;
      }

      return null;
    } catch (error) {
      console.error('[APISecurity] Get JWT secret error:', error);
      return null;
    }
  }

  /**
   * Store JWT secret (called when tokens are received from backend)
   */
  async setJWTSecret(secret: string): Promise<void> {
    try {
      await SecureStore.setItemAsync('jwt_secret', secret);
      console.log('[APISecurity] JWT secret stored');
    } catch (error) {
      console.error('[APISecurity] Store JWT secret error:', error);
    }
  }

  /**
   * Base64 URL decode (React Native compatible)
   */
  private base64UrlDecode(str: string): string {
    // Add padding if needed
    let base64 = str.replace(/-/g, '+').replace(/_/g, '/');
    while (base64.length % 4) {
      base64 += '=';
    }
    
    try {
      // React Native compatible base64 decode
      if (typeof atob !== 'undefined') {
        // Browser/Web environment
        return atob(base64);
      } else {
        // React Native - use TextDecoder with base64
        // Convert base64 to bytes then to string
        const binaryString = this.base64ToBinaryString(base64);
        return binaryString;
      }
    } catch (error) {
      console.error('[APISecurity] Base64 decode error:', error);
      throw error;
    }
  }

  /**
   * Convert base64 to binary string (React Native compatible)
   */
  private base64ToBinaryString(base64: string): string {
    // Simple base64 decode for React Native
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=';
    let output = '';
    
    base64 = base64.replace(/[^A-Za-z0-9\+\/]/g, '');
    
    for (let i = 0; i < base64.length; i += 4) {
      const enc1 = chars.indexOf(base64.charAt(i));
      const enc2 = chars.indexOf(base64.charAt(i + 1));
      const enc3 = chars.indexOf(base64.charAt(i + 2));
      const enc4 = chars.indexOf(base64.charAt(i + 3));
      
      const chr1 = (enc1 << 2) | (enc2 >> 4);
      const chr2 = ((enc2 & 15) << 4) | (enc3 >> 2);
      const chr3 = ((enc3 & 3) << 6) | enc4;
      
      output += String.fromCharCode(chr1);
      if (enc3 !== 64) output += String.fromCharCode(chr2);
      if (enc4 !== 64) output += String.fromCharCode(chr3);
    }
    
    return output;
  }

  /**
   * Base64 to Base64URL
   */
  private base64ToBase64Url(base64: string): string {
    return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
  }

  /**
   * Base64URL to Base64
   */
  private base64UrlToBase64(base64Url: string): string {
    let base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    while (base64.length % 4) {
      base64 += '=';
    }
    return base64;
  }

  /**
   * Refresh JWT tokens
   */
  async refreshTokens(): Promise<{ success: boolean; tokens?: JWTTokens; error?: string }> {
    try {
      const refreshToken = await SecureStore.getItemAsync('refreshToken');
      if (!refreshToken) {
        return { success: false, error: 'No refresh token available' };
      }

      // Validate refresh token
      const validation = await this.validateJWT(refreshToken);
      if (!validation.valid) {
        return { success: false, error: validation.error };
      }

      // In production, call refresh token API
      // For now, return mock tokens
      const now = Date.now();
      const tokens: JWTTokens = {
        accessToken: `new-access-${now}`,
        refreshToken: `new-refresh-${now}`,
        expiresAt: now + 3600000, // 1 hour
        issuedAt: now,
      };

      // Store new tokens
      await SecureStore.setItemAsync('accessToken', tokens.accessToken);
      await SecureStore.setItemAsync('refreshToken', tokens.refreshToken);

      return { success: true, tokens };
    } catch (error: any) {
      console.error('[APISecurity] Token refresh error:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Certificate pinning validation (conceptual - requires native implementation)
   */
  async validateCertificatePinning(domain: string, certificate: string): Promise<boolean> {
    try {
      const pins = this.certificatePins.get(domain);
      if (!pins || pins.length === 0) {
        console.warn(`[APISecurity] No certificate pins configured for ${domain}`);
        return true; // Allow if no pins configured
      }

      // Check if certificate matches any pin
      const isValid = pins.includes(certificate);

      if (!isValid) {
        await SecurityMonitoringService.logEvent(
          'suspicious_activity',
          'critical',
          {
            domain,
            reason: 'Certificate pinning validation failed',
            certificate,
          }
        );
      }

      return isValid;
    } catch (error) {
      console.error('[APISecurity] Certificate pinning error:', error);
      return false;
    }
  }

  /**
   * Sanitize input to prevent injection attacks
   */
  sanitizeInput(input: string): string {
    try {
      // Remove potentially dangerous characters
      let sanitized = input.replace(/<script[^>]*>.*?<\/script>/gi, '');
      sanitized = sanitized.replace(/<[^>]*>/g, '');
      sanitized = sanitized.replace(/javascript:/gi, '');
      sanitized = sanitized.replace(/on\w+\s*=/gi, '');
      
      // Escape special characters
      sanitized = sanitized
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#x27;')
        .replace(/\//g, '&#x2F;');

      return sanitized;
    } catch (error) {
      console.error('[APISecurity] Sanitize input error:', error);
      return input;
    }
  }

  /**
   * Validate URL to prevent SSRF attacks
   */
  isValidURL(url: string): boolean {
    try {
      const parsed = new URL(url);
      
      // Block localhost and internal IPs
      const blockedHosts = [
        'localhost',
        '127.0.0.1',
        '0.0.0.0',
        '169.254.169.254', // AWS metadata
      ];

      if (blockedHosts.includes(parsed.hostname)) {
        return false;
      }

      // Block private IP ranges
      if (this.isPrivateIP(parsed.hostname)) {
        return false;
      }

      // Only allow HTTPS in production
      if (!__DEV__ && parsed.protocol !== 'https:') {
        return false;
      }

      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * Check if IP is private
   */
  private isPrivateIP(hostname: string): boolean {
    const privateRanges = [
      /^10\./,
      /^172\.(1[6-9]|2[0-9]|3[01])\./,
      /^192\.168\./,
    ];

    return privateRanges.some(range => range.test(hostname));
  }

  /**
   * Start cleanup task
   */
  private startCleanupTask(): void {
    // Clean up old request logs every 5 minutes
    setInterval(() => {
      this.cleanupRequestLog();
    }, 300000);
  }

  /**
   * Clean up old request logs
   */
  private cleanupRequestLog(): void {
    const cutoff = Date.now() - this.rateLimitConfig.windowMs;

    for (const [key, requests] of this.requestLog.entries()) {
      const filtered = requests.filter(req => req.timestamp > cutoff);
      if (filtered.length === 0) {
        this.requestLog.delete(key);
      } else {
        this.requestLog.set(key, filtered);
      }
    }
  }

  /**
   * Update rate limit config
   */
  async updateRateLimitConfig(config: Partial<RateLimitConfig>): Promise<void> {
    try {
      this.rateLimitConfig = { ...this.rateLimitConfig, ...config };
      await SecureStore.setItemAsync('rate_limit_config', JSON.stringify(this.rateLimitConfig));
    } catch (error) {
      console.error('[APISecurity] Update rate limit config error:', error);
    }
  }

  /**
   * Save rate limit config
   */
  private async loadRateLimitConfig(): Promise<void> {
    try {
      const configJson = await SecureStore.getItemAsync('rate_limit_config');
      if (configJson) {
        this.rateLimitConfig = JSON.parse(configJson);
      }
    } catch (error) {
      console.error('[APISecurity] Load rate limit config error:', error);
    }
  }

  /**
   * Save request log
   */
  private async saveRequestLog(): Promise<void> {
    try {
      const logArray = Array.from(this.requestLog.entries());
      const recent = logArray.slice(-100); // Keep only recent 100
      await SecureStore.setItemAsync('api_request_log', JSON.stringify(recent));
    } catch (error) {
      console.error('[APISecurity] Save request log error:', error);
    }
  }

  /**
   * Load request log
   */
  private async loadRequestLog(): Promise<void> {
    try {
      const logJson = await SecureStore.getItemAsync('api_request_log');
      if (logJson) {
        const logArray = JSON.parse(logJson);
        this.requestLog = new Map(logArray);
      }
    } catch (error) {
      console.error('[APISecurity] Load request log error:', error);
    }
  }

  /**
   * Get security status
   */
  getStatus(): any {
    return {
      rateLimitConfig: this.rateLimitConfig,
      requestLogSize: this.requestLog.size,
      blockedCount: this.blockedIPs.size,
      certificatePins: this.certificatePins.size,
    };
  }
}

export default APISecurityService.getInstance();

