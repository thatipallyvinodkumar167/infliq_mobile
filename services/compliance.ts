/**
 * Compliance Service
 * GDPR, DPDP (India), CCPA, Dubai Data Law compliance
 */

import * as SecureStore from 'expo-secure-store';
import SecureStorageService from './secureStorage';

export interface UserConsent {
  userId: string;
  consentType: ConsentType;
  granted: boolean;
  timestamp: number;
  ipAddress?: string;
  version: string;
}

export type ConsentType =
  | 'data_collection'
  | 'data_processing'
  | 'data_sharing'
  | 'marketing'
  | 'analytics'
  | 'cookies'
  | 'location_tracking'
  | 'personalization';

export interface DataSubjectRights {
  rightToAccess: boolean;
  rightToRectification: boolean;
  rightToErasure: boolean;
  rightToRestriction: boolean;
  rightToDataPortability: boolean;
  rightToObject: boolean;
  rightToWithdrawConsent: boolean;
}

export interface DataRetentionPolicy {
  dataType: string;
  retentionPeriod: number; // in days
  purpose: string;
  legalBasis: string;
}

export interface PrivacySettings {
  userId: string;
  dataMinimization: boolean;
  pseudonymization: boolean;
  encryption: boolean;
  auditLogging: boolean;
  dataLocalization: string; // country code
  crossBorderTransfer: boolean;
  allowedCountries: string[];
}

class ComplianceService {
  private static instance: ComplianceService;
  private consents: Map<string, UserConsent[]> = new Map();
  private dataRetentionPolicies: DataRetentionPolicy[];
  private privacySettings: Map<string, PrivacySettings> = new Map();

  private constructor() {
    this.dataRetentionPolicies = this.initializeDataRetentionPolicies();
  }

  public static getInstance(): ComplianceService {
    if (!ComplianceService.instance) {
      ComplianceService.instance = new ComplianceService();
    }
    return ComplianceService.instance;
  }

  /**
   * Initialize data retention policies
   */
  private initializeDataRetentionPolicies(): DataRetentionPolicy[] {
    return [
      {
        dataType: 'user_profile',
        retentionPeriod: 365 * 5, // 5 years
        purpose: 'User account management',
        legalBasis: 'Contract',
      },
      {
        dataType: 'chat_messages',
        retentionPeriod: 365 * 2, // 2 years
        purpose: 'Communication history',
        legalBasis: 'Legitimate interest',
      },
      {
        dataType: 'location_data',
        retentionPeriod: 90, // 90 days
        purpose: 'Location-based features',
        legalBasis: 'Consent',
      },
      {
        dataType: 'analytics_data',
        retentionPeriod: 180, // 6 months
        purpose: 'Service improvement',
        legalBasis: 'Legitimate interest',
      },
      {
        dataType: 'security_logs',
        retentionPeriod: 365, // 1 year
        purpose: 'Security and fraud prevention',
        legalBasis: 'Legal obligation',
      },
      {
        dataType: 'financial_data',
        retentionPeriod: 365 * 7, // 7 years
        purpose: 'Tax and accounting',
        legalBasis: 'Legal obligation',
      },
    ];
  }

  /**
   * Initialize compliance service
   */
  async initialize(): Promise<void> {
    try {
      await this.loadConsents();
      await this.loadPrivacySettings();
      this.startDataRetentionCleanup();
      console.log('[Compliance] Service initialized');
    } catch (error) {
      console.error('[Compliance] Initialization error:', error);
    }
  }

  /**
   * Record user consent
   */
  async recordConsent(
    userId: string,
    consentType: ConsentType,
    granted: boolean,
    ipAddress?: string
  ): Promise<UserConsent> {
    try {
      const consent: UserConsent = {
        userId,
        consentType,
        granted,
        timestamp: Date.now(),
        ipAddress,
        version: '1.0',
      };

      // Get existing consents for user
      const userConsents = this.consents.get(userId) || [];
      userConsents.push(consent);
      this.consents.set(userId, userConsents);

      await this.saveConsents();

      console.log(`[Compliance] Consent recorded: ${consentType} - ${granted ? 'GRANTED' : 'DENIED'}`);
      return consent;
    } catch (error) {
      console.error('[Compliance] Record consent error:', error);
      throw error;
    }
  }

  /**
   * Check if user has granted consent
   */
  hasConsent(userId: string, consentType: ConsentType): boolean {
    try {
      const userConsents = this.consents.get(userId);
      if (!userConsents || userConsents.length === 0) {
        return false;
      }

      // Get the most recent consent of this type
      const relevantConsents = userConsents
        .filter(c => c.consentType === consentType)
        .sort((a, b) => b.timestamp - a.timestamp);

      if (relevantConsents.length === 0) {
        return false;
      }

      return relevantConsents[0].granted;
    } catch (error) {
      console.error('[Compliance] Check consent error:', error);
      return false;
    }
  }

  /**
   * Withdraw consent
   */
  async withdrawConsent(userId: string, consentType: ConsentType): Promise<void> {
    try {
      await this.recordConsent(userId, consentType, false);
      console.log(`[Compliance] Consent withdrawn: ${consentType}`);
    } catch (error) {
      console.error('[Compliance] Withdraw consent error:', error);
    }
  }

  /**
   * Get all consents for user
   */
  getUserConsents(userId: string): UserConsent[] {
    return this.consents.get(userId) || [];
  }

  /**
   * Right to Access - Export user data
   */
  async exportUserData(userId: string): Promise<any> {
    try {
      console.log(`[Compliance] Exporting data for user ${userId}`);

      // Collect all user data
      const userData = {
        profile: await SecureStorageService.getItem(`user_profile_${userId}`),
        posts: await SecureStorageService.getItem(`user_posts_${userId}`),
        messages: await SecureStorageService.getItem(`user_messages_${userId}`),
        activity: await SecureStorageService.getItem(`user_activity_${userId}`),
        consents: this.getUserConsents(userId),
        privacySettings: this.privacySettings.get(userId),
      };

      // Create export package
      const exportData = {
        userId,
        exportDate: new Date().toISOString(),
        dataFormat: 'JSON',
        version: '1.0',
        data: userData,
      };

      return exportData;
    } catch (error) {
      console.error('[Compliance] Export user data error:', error);
      throw error;
    }
  }

  /**
   * Right to Erasure - Delete user data
   */
  async eraseUserData(userId: string): Promise<{ success: boolean; report: string[] }> {
    try {
      console.log(`[Compliance] Erasing data for user ${userId}`);
      const report: string[] = [];

      // Delete user data
      const dataTypes = [
        'user_profile',
        'user_posts',
        'user_messages',
        'user_activity',
        'user_settings',
        'user_preferences',
      ];

      for (const dataType of dataTypes) {
        try {
          await SecureStorageService.removeItem(`${dataType}_${userId}`);
          report.push(`Deleted ${dataType}`);
        } catch (error) {
          report.push(`Failed to delete ${dataType}: ${error}`);
        }
      }

      // Delete consents
      this.consents.delete(userId);
      await this.saveConsents();
      report.push('Deleted consent records');

      // Delete privacy settings
      this.privacySettings.delete(userId);
      await this.savePrivacySettings();
      report.push('Deleted privacy settings');

      console.log(`[Compliance] Data erasure completed for user ${userId}`);
      return { success: true, report };
    } catch (error) {
      console.error('[Compliance] Erase user data error:', error);
      return { success: false, report: [`Error: ${error}`] };
    }
  }

  /**
   * Right to Rectification - Update user data
   */
  async rectifyUserData(userId: string, dataType: string, newData: any): Promise<boolean> {
    try {
      console.log(`[Compliance] Rectifying ${dataType} for user ${userId}`);
      
      await SecureStorageService.setItem(`${dataType}_${userId}`, newData);
      
      return true;
    } catch (error) {
      console.error('[Compliance] Rectify user data error:', error);
      return false;
    }
  }

  /**
   * Right to Data Portability
   */
  async generatePortableData(userId: string, format: 'json' | 'csv' = 'json'): Promise<string> {
    try {
      const userData = await this.exportUserData(userId);

      if (format === 'json') {
        return JSON.stringify(userData, null, 2);
      } else {
        // Convert to CSV format
        // Simplified CSV conversion
        return 'dataType,value\n' + Object.entries(userData.data)
          .map(([key, value]) => `${key},"${JSON.stringify(value)}"`)
          .join('\n');
      }
    } catch (error) {
      console.error('[Compliance] Generate portable data error:', error);
      throw error;
    }
  }

  /**
   * Set privacy settings
   */
  async setPrivacySettings(userId: string, settings: Partial<PrivacySettings>): Promise<void> {
    try {
      const existing = this.privacySettings.get(userId) || {
        userId,
        dataMinimization: true,
        pseudonymization: false,
        encryption: true,
        auditLogging: true,
        dataLocalization: 'IN', // Default to India
        crossBorderTransfer: false,
        allowedCountries: [],
      };

      const updated = { ...existing, ...settings };
      this.privacySettings.set(userId, updated);
      await this.savePrivacySettings();

      console.log(`[Compliance] Privacy settings updated for user ${userId}`);
    } catch (error) {
      console.error('[Compliance] Set privacy settings error:', error);
    }
  }

  /**
   * Get privacy settings
   */
  getPrivacySettings(userId: string): PrivacySettings | null {
    return this.privacySettings.get(userId) || null;
  }

  /**
   * Check data retention compliance
   */
  async checkDataRetention(): Promise<{ itemsDeleted: number; report: string[] }> {
    try {
      console.log('[Compliance] Checking data retention...');
      const report: string[] = [];
      let itemsDeleted = 0;

      for (const policy of this.dataRetentionPolicies) {
        const cutoffDate = Date.now() - (policy.retentionPeriod * 24 * 60 * 60 * 1000);
        
        // Check and delete expired data
        // In production, this would query the database
        report.push(`Checked ${policy.dataType} - retention period: ${policy.retentionPeriod} days`);
      }

      console.log(`[Compliance] Data retention check completed - ${itemsDeleted} items deleted`);
      return { itemsDeleted, report };
    } catch (error) {
      console.error('[Compliance] Data retention check error:', error);
      return { itemsDeleted: 0, report: [`Error: ${error}`] };
    }
  }

  /**
   * Start automatic data retention cleanup
   */
  private startDataRetentionCleanup(): void {
    // Run daily
    setInterval(async () => {
      await this.checkDataRetention();
    }, 24 * 60 * 60 * 1000);
  }

  /**
   * Generate privacy notice
   */
  generatePrivacyNotice(jurisdiction: 'GDPR' | 'DPDP' | 'CCPA' | 'Dubai'): string {
    const notices = {
      GDPR: `
GDPR Privacy Notice - Infliq Network

We process your personal data in accordance with the EU General Data Protection Regulation (GDPR).

Your Rights:
- Right to access your personal data
- Right to rectification of inaccurate data
- Right to erasure ("right to be forgotten")
- Right to restriction of processing
- Right to data portability
- Right to object to processing
- Right to withdraw consent

Data Controller: Infliq Network Private Limited
Contact: privacy@infliq.com
      `,
      DPDP: `
DPDP Privacy Notice - Infliq Network

We process your personal data in accordance with the Digital Personal Data Protection Act, 2023 (India).

Your Rights:
- Right to access your personal data
- Right to correction and erasure
- Right to grievance redressal
- Right to nominate

Data Fiduciary: Infliq Network Private Limited
Contact: privacy@infliq.com
      `,
      CCPA: `
CCPA Privacy Notice - Infliq Network

We process your personal information in accordance with the California Consumer Privacy Act (CCPA).

Your Rights:
- Right to know what personal information is collected
- Right to delete personal information
- Right to opt-out of the sale of personal information
- Right to non-discrimination for exercising your rights

Business: Infliq Network Private Limited
Contact: privacy@infliq.com
      `,
      Dubai: `
Dubai Data Law Privacy Notice - Infliq Network

We process your personal data in accordance with Dubai Data Law.

Your Rights:
- Right to access your personal data
- Right to rectification
- Right to erasure
- Right to restrict processing
- Right to data portability

Data Controller: Infliq Network Private Limited
Contact: privacy@infliq.com
      `,
    };

    return notices[jurisdiction];
  }

  /**
   * Save consents
   */
  private async saveConsents(): Promise<void> {
    try {
      const consentsArray = Array.from(this.consents.entries());
      await SecureStorageService.setItem('user_consents', consentsArray);
    } catch (error) {
      console.error('[Compliance] Save consents error:', error);
    }
  }

  /**
   * Load consents
   */
  private async loadConsents(): Promise<void> {
    try {
      const consentsArray = await SecureStorageService.getItem('user_consents');
      if (consentsArray && Array.isArray(consentsArray)) {
        this.consents = new Map(consentsArray);
      }
    } catch (error) {
      console.error('[Compliance] Load consents error:', error);
    }
  }

  /**
   * Save privacy settings
   */
  private async savePrivacySettings(): Promise<void> {
    try {
      const settingsArray = Array.from(this.privacySettings.entries());
      await SecureStorageService.setItem('privacy_settings', settingsArray);
    } catch (error) {
      console.error('[Compliance] Save privacy settings error:', error);
    }
  }

  /**
   * Load privacy settings
   */
  private async loadPrivacySettings(): Promise<void> {
    try {
      const settingsArray = await SecureStorageService.getItem('privacy_settings');
      if (settingsArray && Array.isArray(settingsArray)) {
        this.privacySettings = new Map(settingsArray);
      }
    } catch (error) {
      console.error('[Compliance] Load privacy settings error:', error);
    }
  }

  /**
   * Get compliance status
   */
  getComplianceStatus(): any {
    return {
      totalUsers: this.consents.size,
      totalConsents: Array.from(this.consents.values()).flat().length,
      dataRetentionPolicies: this.dataRetentionPolicies.length,
      privacySettingsConfigured: this.privacySettings.size,
    };
  }
}

export default ComplianceService.getInstance();

