/**
 * Security Monitoring Service
 * Real-time threat detection, anomaly detection, and security event logging
 */

import * as SecureStore from 'expo-secure-store';
import DeviceSecurityService from './deviceSecurity';

export interface SecurityEvent {
  id: string;
  type: SecurityEventType;
  severity: 'low' | 'medium' | 'high' | 'critical';
  timestamp: number;
  userId?: string;
  deviceId?: string;
  ipAddress?: string;
  location?: {
    latitude: number;
    longitude: number;
  };
  details: any;
  resolved: boolean;
  resolvedAt?: number;
  resolution?: string;
}

export type SecurityEventType =
  | 'unauthorized_access'
  | 'suspicious_activity'
  | 'data_breach_attempt'
  | 'account_compromise'
  | 'malware_detected'
  | 'unusual_location'
  | 'rapid_requests'
  | 'failed_login'
  | 'session_hijacking'
  | 'data_exfiltration'
  | 'api_abuse'
  | 'sql_injection'
  | 'xss_attempt'
  | 'csrf_attempt'
  | 'device_change'
  | 'permission_escalation'
  | 'sensitive_data_access';

export interface ThreatIndicator {
  type: string;
  value: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  firstSeen: number;
  lastSeen: number;
  occurrences: number;
}

export interface AnomalyDetection {
  enabled: boolean;
  thresholds: {
    loginAttempts: number;
    apiRequests: number;
    dataTransfer: number;
    locationChanges: number;
  };
  learningMode: boolean;
}

class SecurityMonitoringService {
  private static instance: SecurityMonitoringService;
  private events: SecurityEvent[] = [];
  private threats: Map<string, ThreatIndicator> = new Map();
  private anomalyConfig: AnomalyDetection;
  private behaviorBaseline: Map<string, any> = new Map();

  private constructor() {
    this.anomalyConfig = {
      enabled: true,
      thresholds: {
        loginAttempts: 5,
        apiRequests: 100,
        dataTransfer: 10 * 1024 * 1024, // 10MB
        locationChanges: 3,
      },
      learningMode: true,
    };
  }

  public static getInstance(): SecurityMonitoringService {
    if (!SecurityMonitoringService.instance) {
      SecurityMonitoringService.instance = new SecurityMonitoringService();
    }
    return SecurityMonitoringService.instance;
  }

  /**
   * Initialize security monitoring
   */
  async initialize(): Promise<void> {
    try {
      await this.loadEvents();
      await this.loadThreats();
      await this.loadAnomalyConfig();
      this.startMonitoring();
      console.log('[SecurityMonitoring] Service initialized');
    } catch (error) {
      console.error('[SecurityMonitoring] Initialization error:', error);
    }
  }

  /**
   * Start continuous monitoring
   */
  private startMonitoring(): void {
    // Monitor device security status periodically
    setInterval(async () => {
      await this.checkDeviceSecurity();
    }, 60000); // Every minute

    // Clean up old events periodically
    setInterval(() => {
      this.cleanupOldEvents();
    }, 3600000); // Every hour
  }

  /**
   * Log security event
   */
  async logEvent(
    type: SecurityEventType,
    severity: 'low' | 'medium' | 'high' | 'critical',
    details: any,
    userId?: string,
    ipAddress?: string,
    location?: { latitude: number; longitude: number }
  ): Promise<SecurityEvent> {
    try {
      const deviceId = DeviceSecurityService.getDeviceId() || 'unknown';

      const event: SecurityEvent = {
        id: `evt-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        type,
        severity,
        timestamp: Date.now(),
        userId,
        deviceId,
        ipAddress,
        location,
        details,
        resolved: false,
      };

      this.events.push(event);
      await this.saveEvents();

      // Log to console
      console.warn(`[SecurityEvent] ${severity.toUpperCase()}: ${type}`, details);

      // Send to backend in production
      // await this.sendToBackend(event);

      // Trigger alerts for critical events
      if (severity === 'critical') {
        await this.triggerCriticalAlert(event);
      }

      // Update threat indicators
      await this.updateThreatIndicators(event);

      return event;
    } catch (error) {
      console.error('[SecurityMonitoring] Log event error:', error);
      throw error;
    }
  }

  /**
   * Detect anomalies in user behavior
   */
  async detectAnomaly(
    userId: string,
    action: string,
    metadata: any
  ): Promise<{ isAnomaly: boolean; reason?: string; riskScore: number }> {
    try {
      if (!this.anomalyConfig.enabled) {
        return { isAnomaly: false, riskScore: 0 };
      }

      let riskScore = 0;
      const reasons: string[] = [];

      // Get user's behavior baseline
      const baseline = this.behaviorBaseline.get(userId) || {
        typicalLocations: [],
        typicalDevices: [],
        typicalLoginTimes: [],
        averageApiRequests: 0,
        averageDataTransfer: 0,
      };

      // Check location anomaly
      if (metadata.location) {
        const isUnusualLocation = !baseline.typicalLocations.some(
          (loc: any) => this.calculateDistance(loc, metadata.location) < 100000 // 100km
        );

        if (isUnusualLocation) {
          riskScore += 30;
          reasons.push('Unusual location detected');
        }
      }

      // Check time anomaly
      const hour = new Date().getHours();
      const isUnusualTime = !baseline.typicalLoginTimes.includes(hour);
      if (action === 'login' && isUnusualTime) {
        riskScore += 20;
        reasons.push('Unusual login time');
      }

      // Check device anomaly
      const deviceId = DeviceSecurityService.getDeviceId();
      if (deviceId && !baseline.typicalDevices.includes(deviceId)) {
        riskScore += 40;
        reasons.push('New device detected');
      }

      // Check rapid actions
      if (metadata.actionCount && metadata.actionCount > this.anomalyConfig.thresholds.apiRequests) {
        riskScore += 50;
        reasons.push('Unusual number of actions');
      }

      // Update baseline in learning mode
      if (this.anomalyConfig.learningMode && riskScore < 50) {
        this.updateBaseline(userId, metadata);
      }

      const isAnomaly = riskScore >= 50;

      if (isAnomaly) {
        await this.logEvent(
          'suspicious_activity',
          riskScore > 70 ? 'high' : 'medium',
          { action, reasons, riskScore, metadata },
          userId
        );
      }

      return {
        isAnomaly,
        reason: reasons.join(', '),
        riskScore,
      };
    } catch (error) {
      console.error('[SecurityMonitoring] Anomaly detection error:', error);
      return { isAnomaly: false, riskScore: 0 };
    }
  }

  /**
   * Update user behavior baseline
   */
  private updateBaseline(userId: string, metadata: any): void {
    try {
      const baseline = this.behaviorBaseline.get(userId) || {
        typicalLocations: [],
        typicalDevices: [],
        typicalLoginTimes: [],
        averageApiRequests: 0,
        averageDataTransfer: 0,
      };

      // Update locations
      if (metadata.location && baseline.typicalLocations.length < 10) {
        baseline.typicalLocations.push(metadata.location);
      }

      // Update devices
      const deviceId = DeviceSecurityService.getDeviceId();
      if (deviceId && !baseline.typicalDevices.includes(deviceId)) {
        baseline.typicalDevices.push(deviceId);
      }

      // Update login times
      const hour = new Date().getHours();
      if (!baseline.typicalLoginTimes.includes(hour)) {
        baseline.typicalLoginTimes.push(hour);
      }

      this.behaviorBaseline.set(userId, baseline);
    } catch (error) {
      console.error('[SecurityMonitoring] Update baseline error:', error);
    }
  }

  /**
   * Check device security status
   */
  private async checkDeviceSecurity(): Promise<void> {
    try {
      const status = await DeviceSecurityService.checkSecurityStatus();

      if (status.riskScore > 70) {
        await this.logEvent(
          'malware_detected',
          'high',
          {
            riskScore: status.riskScore,
            threats: status.threats,
          }
        );
      }

      if (status.isRooted || status.isJailbroken) {
        await this.logEvent(
          'device_compromise',
          'critical',
          {
            isRooted: status.isRooted,
            isJailbroken: status.isJailbroken,
          }
        );
      }
    } catch (error) {
      console.error('[SecurityMonitoring] Device security check error:', error);
    }
  }

  /**
   * Update threat indicators
   */
  private async updateThreatIndicators(event: SecurityEvent): Promise<void> {
    try {
      const key = `${event.type}-${event.deviceId || event.ipAddress}`;
      const existing = this.threats.get(key);

      if (existing) {
        existing.lastSeen = event.timestamp;
        existing.occurrences++;
        // Escalate severity if occurrences increase
        if (existing.occurrences > 5 && existing.severity !== 'critical') {
          existing.severity = 'critical';
        }
      } else {
        this.threats.set(key, {
          type: event.type,
          value: event.deviceId || event.ipAddress || 'unknown',
          severity: event.severity,
          firstSeen: event.timestamp,
          lastSeen: event.timestamp,
          occurrences: 1,
        });
      }

      await this.saveThreats();
    } catch (error) {
      console.error('[SecurityMonitoring] Update threat indicators error:', error);
    }
  }

  /**
   * Trigger critical alert
   */
  private async triggerCriticalAlert(event: SecurityEvent): Promise<void> {
    try {
      console.error('🚨 CRITICAL SECURITY ALERT 🚨', event);

      // In production:
      // 1. Send push notification to user
      // 2. Send email alert
      // 3. Notify security team
      // 4. Log to SIEM
      // 5. Trigger automated response (e.g., lock account, block IP)
    } catch (error) {
      console.error('[SecurityMonitoring] Critical alert error:', error);
    }
  }

  /**
   * Calculate distance between two locations (Haversine formula)
   */
  private calculateDistance(
    loc1: { latitude: number; longitude: number },
    loc2: { latitude: number; longitude: number }
  ): number {
    const R = 6371000; // Earth radius in meters
    const φ1 = (loc1.latitude * Math.PI) / 180;
    const φ2 = (loc2.latitude * Math.PI) / 180;
    const Δφ = ((loc2.latitude - loc1.latitude) * Math.PI) / 180;
    const Δλ = ((loc2.longitude - loc1.longitude) * Math.PI) / 180;

    const a =
      Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
      Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c;
  }

  /**
   * Resolve security event
   */
  async resolveEvent(eventId: string, resolution: string): Promise<void> {
    try {
      const event = this.events.find(e => e.id === eventId);
      if (event) {
        event.resolved = true;
        event.resolvedAt = Date.now();
        event.resolution = resolution;
        await this.saveEvents();
      }
    } catch (error) {
      console.error('[SecurityMonitoring] Resolve event error:', error);
    }
  }

  /**
   * Get security events
   */
  getEvents(filter?: {
    type?: SecurityEventType;
    severity?: string;
    userId?: string;
    resolved?: boolean;
    limit?: number;
  }): SecurityEvent[] {
    let filtered = [...this.events];

    if (filter) {
      if (filter.type) {
        filtered = filtered.filter(e => e.type === filter.type);
      }
      if (filter.severity) {
        filtered = filtered.filter(e => e.severity === filter.severity);
      }
      if (filter.userId) {
        filtered = filtered.filter(e => e.userId === filter.userId);
      }
      if (filter.resolved !== undefined) {
        filtered = filtered.filter(e => e.resolved === filter.resolved);
      }
      if (filter.limit) {
        filtered = filtered.slice(-filter.limit);
      }
    }

    return filtered.sort((a, b) => b.timestamp - a.timestamp);
  }

  /**
   * Get threat indicators
   */
  getThreatIndicators(): ThreatIndicator[] {
    return Array.from(this.threats.values());
  }

  /**
   * Get security dashboard data
   */
  getDashboardData(): any {
    const now = Date.now();
    const last24h = now - 24 * 60 * 60 * 1000;
    const last7d = now - 7 * 24 * 60 * 60 * 1000;

    const recentEvents = this.events.filter(e => e.timestamp > last24h);
    const weekEvents = this.events.filter(e => e.timestamp > last7d);

    return {
      totalEvents: this.events.length,
      last24h: recentEvents.length,
      last7d: weekEvents.length,
      critical: recentEvents.filter(e => e.severity === 'critical').length,
      high: recentEvents.filter(e => e.severity === 'high').length,
      medium: recentEvents.filter(e => e.severity === 'medium').length,
      low: recentEvents.filter(e => e.severity === 'low').length,
      unresolved: this.events.filter(e => !e.resolved).length,
      threatIndicators: this.threats.size,
      topThreats: Array.from(this.threats.values())
        .sort((a, b) => b.occurrences - a.occurrences)
        .slice(0, 10),
    };
  }

  /**
   * Clean up old events
   */
  private cleanupOldEvents(): void {
    const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000; // 30 days
    this.events = this.events.filter(e => e.timestamp > cutoff);
    this.saveEvents();
  }

  /**
   * Save events to storage
   */
  private async saveEvents(): Promise<void> {
    try {
      // Only save recent events to avoid storage limits
      const recentEvents = this.events.slice(-1000);
      await SecureStore.setItemAsync('security_events', JSON.stringify(recentEvents));
    } catch (error) {
      console.error('[SecurityMonitoring] Save events error:', error);
    }
  }

  /**
   * Load events from storage
   */
  private async loadEvents(): Promise<void> {
    try {
      const eventsJson = await SecureStore.getItemAsync('security_events');
      if (eventsJson) {
        this.events = JSON.parse(eventsJson);
      }
    } catch (error) {
      console.error('[SecurityMonitoring] Load events error:', error);
    }
  }

  /**
   * Save threats to storage
   */
  private async saveThreats(): Promise<void> {
    try {
      const threatsArray = Array.from(this.threats.values());
      await SecureStore.setItemAsync('threat_indicators', JSON.stringify(threatsArray));
    } catch (error) {
      console.error('[SecurityMonitoring] Save threats error:', error);
    }
  }

  /**
   * Load threats from storage
   */
  private async loadThreats(): Promise<void> {
    try {
      const threatsJson = await SecureStore.getItemAsync('threat_indicators');
      if (threatsJson) {
        const threatsArray = JSON.parse(threatsJson);
        threatsArray.forEach((threat: ThreatIndicator) => {
          const key = `${threat.type}-${threat.value}`;
          this.threats.set(key, threat);
        });
      }
    } catch (error) {
      console.error('[SecurityMonitoring] Load threats error:', error);
    }
  }

  /**
   * Load anomaly config
   */
  private async loadAnomalyConfig(): Promise<void> {
    try {
      const configJson = await SecureStore.getItemAsync('anomaly_config');
      if (configJson) {
        this.anomalyConfig = JSON.parse(configJson);
      }
    } catch (error) {
      console.error('[SecurityMonitoring] Load anomaly config error:', error);
    }
  }

  /**
   * Update anomaly config
   */
  async updateAnomalyConfig(config: Partial<AnomalyDetection>): Promise<void> {
    try {
      this.anomalyConfig = { ...this.anomalyConfig, ...config };
      await SecureStore.setItemAsync('anomaly_config', JSON.stringify(this.anomalyConfig));
    } catch (error) {
      console.error('[SecurityMonitoring] Update anomaly config error:', error);
    }
  }
}

export default SecurityMonitoringService.getInstance();

