/**
 * Secure Storage Service
 * Encrypted data storage at rest with key rotation
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import EncryptionService from './encryption';
import { EncryptedData } from './encryption';

export interface StorageMetadata {
  encrypted: boolean;
  createdAt: number;
  lastModified: number;
  version: string;
  checksum: string;
}

class SecureStorageService {
  private static instance: SecureStorageService;
  private readonly STORAGE_VERSION = '1.0';
  private keyRotationInterval = 24 * 60 * 60 * 1000; // 24 hours
  private lastKeyRotation = 0;

  private constructor() {}

  public static getInstance(): SecureStorageService {
    if (!SecureStorageService.instance) {
      SecureStorageService.instance = new SecureStorageService();
    }
    return SecureStorageService.instance;
  }

  /**
   * Initialize secure storage
   */
  async initialize(): Promise<void> {
    try {
      await this.checkKeyRotation();
      console.log('[SecureStorage] Service initialized');
    } catch (error) {
      console.error('[SecureStorage] Initialization error:', error);
    }
  }

  /**
   * Securely store data with encryption
   */
  async setItem(key: string, value: any, encrypt: boolean = true): Promise<void> {
    try {
      const stringValue = typeof value === 'string' ? value : JSON.stringify(value);

      if (encrypt) {
        // Encrypt the data
        const encrypted = await EncryptionService.encrypt(stringValue);
        
        // Create metadata
        const metadata: StorageMetadata = {
          encrypted: true,
          createdAt: Date.now(),
          lastModified: Date.now(),
          version: this.STORAGE_VERSION,
          checksum: await this.calculateChecksum(stringValue),
        };

        // Store encrypted data with metadata
        const storageData = {
          data: encrypted,
          metadata,
        };

        await AsyncStorage.setItem(key, JSON.stringify(storageData));
      } else {
        // Store without encryption (for non-sensitive data)
        const metadata: StorageMetadata = {
          encrypted: false,
          createdAt: Date.now(),
          lastModified: Date.now(),
          version: this.STORAGE_VERSION,
          checksum: await this.calculateChecksum(stringValue),
        };

        const storageData = {
          data: stringValue,
          metadata,
        };

        await AsyncStorage.setItem(key, JSON.stringify(storageData));
      }
    } catch (error) {
      console.error(`[SecureStorage] Error storing item ${key}:`, error);
      throw error;
    }
  }

  /**
   * Retrieve and decrypt data
   */
  async getItem(key: string): Promise<any | null> {
    try {
      const storedData = await AsyncStorage.getItem(key);
      if (!storedData) {
        return null;
      }

      const parsed = JSON.parse(storedData);
      const { data, metadata } = parsed;

      if (metadata.encrypted) {
        // Decrypt the data
        const decrypted = await EncryptionService.decrypt(data);
        
        // Verify checksum
        const checksum = await this.calculateChecksum(decrypted);
        if (checksum !== metadata.checksum) {
          console.warn(`[SecureStorage] Checksum mismatch for ${key}`);
          // Data may be corrupted or tampered with
          return null;
        }

        // Try to parse as JSON
        try {
          return JSON.parse(decrypted);
        } catch {
          return decrypted;
        }
      } else {
        // Return unencrypted data
        try {
          return JSON.parse(data);
        } catch {
          return data;
        }
      }
    } catch (error) {
      console.error(`[SecureStorage] Error retrieving item ${key}:`, error);
      return null;
    }
  }

  /**
   * Remove item from storage
   */
  async removeItem(key: string): Promise<void> {
    try {
      await AsyncStorage.removeItem(key);
    } catch (error) {
      console.error(`[SecureStorage] Error removing item ${key}:`, error);
    }
  }

  /**
   * Clear all storage
   */
  async clear(): Promise<void> {
    try {
      await AsyncStorage.clear();
    } catch (error) {
      console.error('[SecureStorage] Error clearing storage:', error);
    }
  }

  /**
   * Get all keys
   */
  async getAllKeys(): Promise<string[]> {
    try {
      return await AsyncStorage.getAllKeys();
    } catch (error) {
      console.error('[SecureStorage] Error getting keys:', error);
      return [];
    }
  }

  /**
   * Store in secure store (for highly sensitive data like tokens)
   */
  async setSecureItem(key: string, value: string): Promise<void> {
    try {
      await SecureStore.setItemAsync(key, value);
    } catch (error) {
      console.error(`[SecureStorage] Error storing secure item ${key}:`, error);
      throw error;
    }
  }

  /**
   * Retrieve from secure store
   */
  async getSecureItem(key: string): Promise<string | null> {
    try {
      return await SecureStore.getItemAsync(key);
    } catch (error) {
      console.error(`[SecureStorage] Error retrieving secure item ${key}:`, error);
      return null;
    }
  }

  /**
   * Remove from secure store
   */
  async removeSecureItem(key: string): Promise<void> {
    try {
      await SecureStore.deleteItemAsync(key);
    } catch (error) {
      console.error(`[SecureStorage] Error removing secure item ${key}:`, error);
    }
  }

  /**
   * Calculate checksum for data integrity
   */
  private async calculateChecksum(data: string): Promise<string> {
    try {
      return await EncryptionService.hash(data);
    } catch (error) {
      console.error('[SecureStorage] Checksum calculation error:', error);
      return '';
    }
  }

  /**
   * Check and perform key rotation if needed
   */
  private async checkKeyRotation(): Promise<void> {
    try {
      const lastRotationStr = await SecureStore.getItemAsync('last_key_rotation');
      this.lastKeyRotation = lastRotationStr ? parseInt(lastRotationStr, 10) : 0;

      const now = Date.now();
      if (now - this.lastKeyRotation > this.keyRotationInterval) {
        await this.rotateKeys();
      }
    } catch (error) {
      console.error('[SecureStorage] Key rotation check error:', error);
    }
  }

  /**
   * Rotate encryption keys
   */
  private async rotateKeys(): Promise<void> {
    try {
      console.log('[SecureStorage] Starting key rotation...');

      // Get all keys
      const keys = await this.getAllKeys();

      // Re-encrypt all encrypted items with new key
      for (const key of keys) {
        try {
          const item = await this.getItem(key);
          if (item) {
            await this.setItem(key, item, true);
          }
        } catch (error) {
          console.error(`[SecureStorage] Error rotating key for ${key}:`, error);
        }
      }

      // Update last rotation timestamp
      this.lastKeyRotation = Date.now();
      await SecureStore.setItemAsync('last_key_rotation', this.lastKeyRotation.toString());

      console.log('[SecureStorage] Key rotation completed');
    } catch (error) {
      console.error('[SecureStorage] Key rotation error:', error);
    }
  }

  /**
   * Export encrypted backup of all data
   */
  async exportBackup(): Promise<string | null> {
    try {
      const keys = await this.getAllKeys();
      const backup: any = {};

      for (const key of keys) {
        const value = await AsyncStorage.getItem(key);
        if (value) {
          backup[key] = value;
        }
      }

      // Encrypt entire backup
      const backupJson = JSON.stringify(backup);
      const encrypted = await EncryptionService.encrypt(backupJson);
      
      return JSON.stringify(encrypted);
    } catch (error) {
      console.error('[SecureStorage] Export backup error:', error);
      return null;
    }
  }

  /**
   * Import encrypted backup
   */
  async importBackup(encryptedBackup: string): Promise<boolean> {
    try {
      const encrypted: EncryptedData = JSON.parse(encryptedBackup);
      const decrypted = await EncryptionService.decrypt(encrypted);
      const backup = JSON.parse(decrypted);

      for (const [key, value] of Object.entries(backup)) {
        await AsyncStorage.setItem(key, value as string);
      }

      return true;
    } catch (error) {
      console.error('[SecureStorage] Import backup error:', error);
      return false;
    }
  }

  /**
   * Get storage statistics
   */
  async getStorageStats(): Promise<any> {
    try {
      const keys = await this.getAllKeys();
      let totalSize = 0;
      let encryptedCount = 0;
      let unencryptedCount = 0;

      for (const key of keys) {
        const value = await AsyncStorage.getItem(key);
        if (value) {
          totalSize += value.length;
          
          try {
            const parsed = JSON.parse(value);
            if (parsed.metadata?.encrypted) {
              encryptedCount++;
            } else {
              unencryptedCount++;
            }
          } catch {
            unencryptedCount++;
          }
        }
      }

      return {
        totalKeys: keys.length,
        totalSize,
        encryptedCount,
        unencryptedCount,
        lastKeyRotation: new Date(this.lastKeyRotation).toISOString(),
      };
    } catch (error) {
      console.error('[SecureStorage] Storage stats error:', error);
      return null;
    }
  }
}

export default SecureStorageService.getInstance();

