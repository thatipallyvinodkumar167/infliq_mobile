/**
 * Security Manager
 * Central coordinator for all security services
 */

import DeviceSecurityService from './deviceSecurity';
import EncryptionService from './encryption';
import SecureAuthService from './secureAuth';
import SecurityMonitoringService from './securityMonitoring';
import APISecurityService from './apiSecurity';
import SecureStorageService from './secureStorage';
import ComplianceService from './compliance';

export interface SecurityConfig {
  enableDeviceSecurity: boolean;
  enableEncryption: boolean;
  enableMFA: boolean;
  enableMonitoring: boolean;
  enableCompliance: boolean;
  strictMode: boolean;
  autoRotateKeys: boolean;
  logLevel: 'debug' | 'info' | 'warn' | 'error';
}

export interface SecurityStatus {
  initialized: boolean;
  device: {
    secure: boolean;
    riskScore: number;
    threats: string[];
  };
  encryption: {
    enabled: boolean;
    conversationCount: number;
  };
  authentication: {
    authenticated: boolean;
    mfaEnabled: boolean;
  };
  monitoring: {
    eventsCount: number;
    threatsCount: number;
    unresolved: number;
  };
  compliance: {
    totalUsers: number;
    totalConsents: number;
  };
  overallRiskScore: number;
  lastCheck: number;
}

class SecurityManager {
  private static instance: SecurityManager;
  private initialized: boolean = false;
  private config: SecurityConfig;

  private constructor() {
    this.config = {
      enableDeviceSecurity: true,
      enableEncryption: true,
      enableMFA: true,
      enableMonitoring: true,
      enableCompliance: true,
      strictMode: false,
      autoRotateKeys: true,
      logLevel: 'info',
    };
  }

  public static getInstance(): SecurityManager {
    if (!SecurityManager.instance) {
      SecurityManager.instance = new SecurityManager();
    }
    return SecurityManager.instance;
  }

  /**
   * Initialize all security services
   */
  async initialize(config?: Partial<SecurityConfig>): Promise<void> {
    try {
      if (this.initialized) {
        console.log('[SecurityManager] Already initialized');
        return;
      }

      // Update config
      if (config) {
        this.config = { ...this.config, ...config };
      }

      console.log('[SecurityManager] Initializing security services...');

      // Initialize services in order
      const initPromises: Promise<void>[] = [];

      // 1. Device Security (foundational)
      if (this.config.enableDeviceSecurity) {
        initPromises.push(
          DeviceSecurityService.initialize()
            .then(() => console.log('✓ Device Security initialized'))
            .catch(err => console.error('✗ Device Security failed:', err))
        );
      }

      // 2. Encryption (required for secure storage)
      if (this.config.enableEncryption) {
        initPromises.push(
          EncryptionService.initialize()
            .then(() => console.log('✓ Encryption Service initialized'))
            .catch(err => console.error('✗ Encryption Service failed:', err))
        );
      }

      // Wait for foundational services
      await Promise.all(initPromises);

      // 3. Secure Storage (depends on encryption)
      initPromises.length = 0;
      initPromises.push(
        SecureStorageService.initialize()
          .then(() => console.log('✓ Secure Storage initialized'))
          .catch(err => console.error('✗ Secure Storage failed:', err))
      );

      // 4. Authentication (depends on encryption and storage)
      initPromises.push(
        SecureAuthService.initialize()
          .then(() => console.log('✓ Secure Auth initialized'))
          .catch(err => console.error('✗ Secure Auth failed:', err))
      );

      // 5. API Security
      initPromises.push(
        APISecurityService.initialize()
          .then(() => console.log('✓ API Security initialized'))
          .catch(err => console.error('✗ API Security failed:', err))
      );

      // Wait for secondary services
      await Promise.all(initPromises);

      // 6. Monitoring (can run independently)
      if (this.config.enableMonitoring) {
        SecurityMonitoringService.initialize()
          .then(() => console.log('✓ Security Monitoring initialized'))
          .catch(err => console.error('✗ Security Monitoring failed:', err));
      }

      // 7. Compliance (can run independently)
      if (this.config.enableCompliance) {
        ComplianceService.initialize()
          .then(() => console.log('✓ Compliance Service initialized'))
          .catch(err => console.error('✗ Compliance Service failed:', err));
      }

      this.initialized = true;

      // Perform initial security check
      await this.performSecurityCheck();

      console.log('[SecurityManager] ✅ All security services initialized successfully');
    } catch (error) {
      console.error('[SecurityManager] Initialization error:', error);
      throw error;
    }
  }

  /**
   * Perform comprehensive security check
   */
  async performSecurityCheck(): Promise<SecurityStatus> {
    try {
      // Get device security status
      const deviceStatus = await DeviceSecurityService.checkSecurityStatus();
      
      // Get encryption status
      const encryptionStatus = EncryptionService.getStatus();
      
      // Get auth session
      const authSession = SecureAuthService.getSession();
      const mfaConfig = SecureAuthService.getMFAConfig();
      
      // Get monitoring data
      const monitoringDashboard = SecurityMonitoringService.getDashboardData();
      
      // Get compliance status
      const complianceStatus = ComplianceService.getComplianceStatus();

      // Calculate overall risk score
      const overallRiskScore = this.calculateOverallRiskScore({
        deviceRiskScore: deviceStatus.riskScore,
        authRiskScore: authSession?.riskScore || 0,
        threats: monitoringDashboard.unresolved,
      });

      const status: SecurityStatus = {
        initialized: this.initialized,
        device: {
          secure: deviceStatus.riskScore < 50,
          riskScore: deviceStatus.riskScore,
          threats: deviceStatus.threats,
        },
        encryption: {
          enabled: encryptionStatus.initialized,
          conversationCount: encryptionStatus.conversationCount,
        },
        authentication: {
          authenticated: authSession !== null,
          mfaEnabled: mfaConfig?.enabled || false,
        },
        monitoring: {
          eventsCount: monitoringDashboard.totalEvents,
          threatsCount: monitoringDashboard.threatIndicators,
          unresolved: monitoringDashboard.unresolved,
        },
        compliance: {
          totalUsers: complianceStatus.totalUsers,
          totalConsents: complianceStatus.totalConsents,
        },
        overallRiskScore,
        lastCheck: Date.now(),
      };

      // Log security warnings
      if (overallRiskScore > 70) {
        console.error('🚨 HIGH SECURITY RISK DETECTED 🚨', status);
        await SecurityMonitoringService.logEvent(
          'suspicious_activity',
          'critical',
          { status, reason: 'High overall risk score' }
        );
      } else if (overallRiskScore > 40) {
        console.warn('⚠️ MODERATE SECURITY RISK', status);
      }

      return status;
    } catch (error) {
      console.error('[SecurityManager] Security check error:', error);
      throw error;
    }
  }

  /**
   * Calculate overall risk score
   */
  private calculateOverallRiskScore(params: {
    deviceRiskScore: number;
    authRiskScore: number;
    threats: number;
  }): number {
    const { deviceRiskScore, authRiskScore, threats } = params;
    
    // Weighted average
    const weights = {
      device: 0.4,
      auth: 0.3,
      threats: 0.3,
    };

    const threatScore = Math.min(threats * 10, 100);

    const score = 
      (deviceRiskScore * weights.device) +
      (authRiskScore * weights.auth) +
      (threatScore * weights.threats);

    return Math.round(Math.min(score, 100));
  }

  /**
   * Enable strict security mode
   */
  async enableStrictMode(): Promise<void> {
    try {
      this.config.strictMode = true;
      
      // Perform comprehensive security check
      const status = await this.performSecurityCheck();
      
      // Block if risk score is too high
      if (status.overallRiskScore > 50) {
        throw new Error('Cannot enable strict mode - security risk too high');
      }

      // Enable all security features
      this.config.enableDeviceSecurity = true;
      this.config.enableEncryption = true;
      this.config.enableMFA = true;
      this.config.enableMonitoring = true;
      this.config.enableCompliance = true;

      console.log('[SecurityManager] Strict security mode enabled');
    } catch (error) {
      console.error('[SecurityManager] Enable strict mode error:', error);
      throw error;
    }
  }

  /**
   * Disable strict security mode
   */
  disableStrictMode(): void {
    this.config.strictMode = false;
    console.log('[SecurityManager] Strict security mode disabled');
  }

  /**
   * Update configuration
   */
  updateConfig(config: Partial<SecurityConfig>): void {
    this.config = { ...this.config, ...config };
    console.log('[SecurityManager] Configuration updated', this.config);
  }

  /**
   * Get current configuration
   */
  getConfig(): SecurityConfig {
    return { ...this.config };
  }

  /**
   * Get security dashboard data
   */
  async getDashboard(): Promise<any> {
    try {
      const status = await this.performSecurityCheck();
      const monitoringDashboard = SecurityMonitoringService.getDashboardData();
      const apiStatus = APISecurityService.getStatus();
      const storageStats = await SecureStorageService.getStorageStats();

      return {
        status,
        monitoring: monitoringDashboard,
        api: apiStatus,
        storage: storageStats,
        config: this.config,
      };
    } catch (error) {
      console.error('[SecurityManager] Get dashboard error:', error);
      return null;
    }
  }

  /**
   * Emergency lockdown
   */
  async emergencyLockdown(reason: string): Promise<void> {
    try {
      console.error('🚨 EMERGENCY LOCKDOWN INITIATED 🚨', reason);

      // Log security event
      await SecurityMonitoringService.logEvent(
        'suspicious_activity',
        'critical',
        { reason, action: 'emergency_lockdown' }
      );

      // Logout user
      await SecureAuthService.logout();

      // Clear sensitive data
      await SecureStorageService.clear();

      // Disable features
      this.config.enableDeviceSecurity = false;
      this.config.enableMFA = false;

      console.log('[SecurityManager] Emergency lockdown completed');
    } catch (error) {
      console.error('[SecurityManager] Emergency lockdown error:', error);
    }
  }

  /**
   * Check if initialized
   */
  isInitialized(): boolean {
    return this.initialized;
  }

  /**
   * Get security recommendations
   */
  async getSecurityRecommendations(): Promise<string[]> {
    try {
      const recommendations: string[] = [];
      const status = await this.performSecurityCheck();

      if (!status.device.secure) {
        recommendations.push(...DeviceSecurityService.getSecurityRecommendations());
      }

      if (!status.authentication.mfaEnabled) {
        recommendations.push('Enable Multi-Factor Authentication for enhanced security');
      }

      if (status.monitoring.unresolved > 10) {
        recommendations.push('Review and resolve pending security events');
      }

      if (status.overallRiskScore > 50) {
        recommendations.push('Overall security risk is elevated - review security settings');
      }

      if (!this.config.autoRotateKeys) {
        recommendations.push('Enable automatic key rotation for better security');
      }

      if (!this.config.strictMode) {
        recommendations.push('Consider enabling strict security mode for maximum protection');
      }

      return recommendations;
    } catch (error) {
      console.error('[SecurityManager] Get recommendations error:', error);
      return [];
    }
  }
}

export default SecurityManager.getInstance();

