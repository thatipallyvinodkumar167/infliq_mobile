import { Platform, Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ScreenshotProtectionService } from './screenshotProtection';

export interface ChatSettings {
  focusMode: FocusMode | null;
  autoDeleteDuration: '24h' | '7d' | '30d' | '1y' | null;
}

export interface FocusMode {
  id: string;
  name: string;
  icon: string;
  color: string;
  isActive: boolean;
  schedule?: {
    startTime?: string; // HH:MM format
    endTime?: string;   // HH:MM format
    days?: number[];    // 0-6 (Sunday-Saturday)
  };
  settings: {
    blockNotifications: boolean;
    autoReply: boolean;
    autoReplyMessage?: string;
    showStatus: boolean;
    allowUrgentMessages: boolean;
  };
}

export interface MessageWithDeletion {
  id: string;
  chatId: string;
  senderId: string;
  senderName: string;
  senderAvatar: string;
  content: string;
  timestamp: string;
  isRead: boolean;
  messageType: 'text' | 'image' | 'video' | 'audio' | 'call';
  deliveryStatus: 'sending' | 'sent' | 'delivered' | 'read';
  autoDeleteAt?: string | null;
  isDeleted?: boolean;
}

const CHAT_SETTINGS_KEY = 'infliq_chat_settings';
const SCHEDULED_DELETIONS_KEY = 'infliq_scheduled_deletions';

export class ChatSecurityService {
  // Focus Mode Management
  static async getFocusMode(chatId: string): Promise<FocusMode | null> {
    try {
      const settings = await this.getChatSettings(chatId);
      return settings.focusMode || null;
    } catch (error) {
      console.error('Error getting focus mode:', error);
      return null;
    }
  }

  static async setFocusMode(chatId: string, focusMode: FocusMode | null): Promise<void> {
    try {
      const settings = await this.getChatSettings(chatId);
      settings.focusMode = focusMode;
      await this.saveChatSettings(chatId, settings);
    } catch (error) {
      console.error('Error setting focus mode:', error);
      throw error;
    }
  }

  static async toggleFocusMode(chatId: string, focusModeId: string): Promise<void> {
    try {
      const settings = await this.getChatSettings(chatId);
      if (settings.focusMode && settings.focusMode.id === focusModeId) {
        // Toggle current focus mode
        settings.focusMode.isActive = !settings.focusMode.isActive;
      } else {
        // Set new focus mode
        const focusMode = this.getDefaultFocusModes().find(fm => fm.id === focusModeId);
        if (focusMode) {
          settings.focusMode = { ...focusMode, isActive: true };
        }
      }
      await this.saveChatSettings(chatId, settings);
    } catch (error) {
      console.error('Error toggling focus mode:', error);
      throw error;
    }
  }

  static getDefaultFocusModes(): FocusMode[] {
    return [
      {
        id: 'driving',
        name: 'Driving Mode',
        icon: '🚗',
        color: '#10B981',
        isActive: false,
        settings: {
          blockNotifications: true,
          autoReply: true,
          autoReplyMessage: "I'm currently driving and will respond when it's safe to do so.",
          showStatus: true,
          allowUrgentMessages: true,
        },
      },
      {
        id: 'sleep',
        name: 'Sleep Mode',
        icon: '🌙',
        color: '#3B82F6',
        isActive: false,
        schedule: {
          startTime: '22:00',
          endTime: '08:00',
          days: [0, 1, 2, 3, 4, 5, 6], // All days
        },
        settings: {
          blockNotifications: true,
          autoReply: true,
          autoReplyMessage: "I'm currently sleeping. Your message will be delivered at 8:00 AM.",
          showStatus: true,
          allowUrgentMessages: true,
        },
      },
      {
        id: 'work',
        name: 'Work Mode',
        icon: '💼',
        color: '#F59E0B',
        isActive: false,
        schedule: {
          startTime: '09:00',
          endTime: '17:00',
          days: [1, 2, 3, 4, 5], // Monday-Friday
        },
        settings: {
          blockNotifications: false,
          autoReply: true,
          autoReplyMessage: "I'm currently at work and will respond during breaks.",
          showStatus: true,
          allowUrgentMessages: true,
        },
      },
      {
        id: 'custom',
        name: 'Custom Mode',
        icon: '⚙️',
        color: '#8B5CF6',
        isActive: false,
        settings: {
          blockNotifications: false,
          autoReply: false,
          showStatus: true,
          allowUrgentMessages: true,
        },
      },
    ];
  }

  static async isFocusModeActive(chatId: string): Promise<boolean> {
    try {
      const focusMode = await this.getFocusMode(chatId);
      return focusMode?.isActive || false;
    } catch (error) {
      console.error('Error checking focus mode status:', error);
      return false;
    }
  }

  static async getAutoReplyMessage(chatId: string): Promise<string | null> {
    try {
      const focusMode = await this.getFocusMode(chatId);
      if (focusMode?.isActive && focusMode.settings.autoReply) {
        return focusMode.settings.autoReplyMessage || null;
      }
      return null;
    } catch (error) {
      console.error('Error getting auto-reply message:', error);
      return null;
    }
  }

  static async shouldBlockNotification(chatId: string): Promise<boolean> {
    try {
      const focusMode = await this.getFocusMode(chatId);
      return focusMode?.isActive && focusMode.settings.blockNotifications || false;
    } catch (error) {
      console.error('Error checking notification block status:', error);
      return false;
    }
  }

  static async shouldShowStatus(chatId: string): Promise<boolean> {
    try {
      const focusMode = await this.getFocusMode(chatId);
      return focusMode?.isActive && focusMode.settings.showStatus || false;
    } catch (error) {
      console.error('Error checking status visibility:', error);
      return false;
    }
  }

  static async allowUrgentMessage(chatId: string): Promise<boolean> {
    try {
      const focusMode = await this.getFocusMode(chatId);
      return focusMode?.isActive && focusMode.settings.allowUrgentMessages || true;
    } catch (error) {
      console.error('Error checking urgent message allowance:', error);
      return true;
    }
  }

  // Timer functionality for focus modes
  static async getFocusModeTimer(chatId: string): Promise<{ remainingTime: number; isActive: boolean } | null> {
    try {
      const focusMode = await this.getFocusMode(chatId);
      if (!focusMode?.isActive || !focusMode.schedule) {
        return null;
      }

      const now = new Date();
      const currentTime = now.getHours() * 60 + now.getMinutes();
      const startTime = this.parseTimeString(focusMode.schedule.startTime || '00:00');
      const endTime = this.parseTimeString(focusMode.schedule.endTime || '23:59');
      
      // Check if current day is in schedule
      const currentDay = now.getDay();
      if (focusMode.schedule.days && !focusMode.schedule.days.includes(currentDay)) {
        return { remainingTime: 0, isActive: false };
      }

      // Check if we're in the scheduled time
      if (currentTime >= startTime && currentTime <= endTime) {
        const remainingMinutes = endTime - currentTime;
        return { remainingTime: remainingMinutes, isActive: true };
      }

      return { remainingTime: 0, isActive: false };
    } catch (error) {
      console.error('Error getting focus mode timer:', error);
      return null;
    }
  }

  private static parseTimeString(timeStr: string): number {
    const [hours, minutes] = timeStr.split(':').map(Number);
    return hours * 60 + minutes;
  }

  static formatTimeRemaining(minutes: number): string {
    if (minutes <= 0) return '0m';
    
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    
    if (hours > 0) {
      return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
    }
    return `${mins}m`;
  }

  // Auto-Deletion Features
  static async setAutoDeleteDuration(chatId: string, duration: '24h' | '7d' | '30d' | '1y' | null): Promise<void> {
    try {
      const settings = await this.getChatSettings(chatId);
      settings.autoDeleteDuration = duration;
      await this.saveChatSettings(chatId, settings);
    } catch (error) {
      console.error('Error setting auto-delete duration:', error);
      throw error;
    }
  }

  static async getAutoDeleteDuration(chatId: string): Promise<'24h' | '7d' | '30d' | '1y' | null> {
    try {
      const settings = await this.getChatSettings(chatId);
      return settings.autoDeleteDuration || null;
    } catch (error) {
      console.error('Error getting auto-delete duration:', error);
      return null;
    }
  }

  static calculateDeleteTime(duration: '24h' | '7d' | '30d' | '1y'): Date {
    const now = new Date();
    
    switch (duration) {
      case '24h':
        return new Date(now.getTime() + 24 * 60 * 60 * 1000);
      case '7d':
        return new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
      case '30d':
        return new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
      case '1y':
        return new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000);
      default:
        throw new Error('Invalid duration');
    }
  }

  static async scheduleMessageDeletion(message: MessageWithDeletion, chatId: string): Promise<MessageWithDeletion> {
    try {
      const duration = await this.getAutoDeleteDuration(chatId);
      
      if (!duration) {
        return message;
      }

      const deleteTime = this.calculateDeleteTime(duration);
      const messageWithDeletion: MessageWithDeletion = {
        ...message,
        autoDeleteAt: deleteTime.toISOString()
      };

      // Store scheduled deletion
      await this.addScheduledDeletion(messageWithDeletion);
      
      return messageWithDeletion;
    } catch (error) {
      console.error('Error scheduling message deletion:', error);
      return message;
    }
  }

  static async processScheduledDeletions(): Promise<void> {
    try {
      const scheduledDeletions = await this.getScheduledDeletions();
      const now = new Date();
      
      for (const deletion of scheduledDeletions) {
        if (deletion.autoDeleteAt && new Date(deletion.autoDeleteAt) <= now) {
          await this.deleteMessage(deletion.id, deletion.chatId);
          await this.removeScheduledDeletion(deletion.id);
        }
      }
    } catch (error) {
      console.error('Error processing scheduled deletions:', error);
    }
  }

  static async deleteMessage(messageId: string, chatId: string): Promise<void> {
    try {
      // Load current messages
      const storedMessages = await AsyncStorage.getItem(`infliq_messages_${chatId}`);
      if (storedMessages) {
        const messages: MessageWithDeletion[] = JSON.parse(storedMessages);
        
        // Mark message as deleted instead of removing it completely
        const updatedMessages = messages.map(msg => 
          msg.id === messageId 
            ? { ...msg, isDeleted: true, content: 'This message was automatically deleted', autoDeleteAt: null }
            : msg
        );
        
        await AsyncStorage.setItem(`infliq_messages_${chatId}`, JSON.stringify(updatedMessages));
      }
    } catch (error) {
      console.error('Error deleting message:', error);
      throw error;
    }
  }

  static async manualDeleteMessage(messageId: string, chatId: string): Promise<void> {
    try {
      await this.deleteMessage(messageId, chatId);
      await this.removeScheduledDeletion(messageId);
    } catch (error) {
      console.error('Error manually deleting message:', error);
      throw error;
    }
  }

  // Private helper methods
  private static async getChatSettings(chatId: string): Promise<ChatSettings> {
    try {
      const stored = await AsyncStorage.getItem(`${CHAT_SETTINGS_KEY}_${chatId}`);
      return stored ? JSON.parse(stored) : { focusMode: null, autoDeleteDuration: null };
    } catch (error) {
      console.error('Error getting chat settings:', error);
      return { focusMode: null, autoDeleteDuration: null };
    }
  }

  private static async saveChatSettings(chatId: string, settings: ChatSettings): Promise<void> {
    try {
      await AsyncStorage.setItem(`${CHAT_SETTINGS_KEY}_${chatId}`, JSON.stringify(settings));
    } catch (error) {
      console.error('Error saving chat settings:', error);
      throw error;
    }
  }

  private static async getScheduledDeletions(): Promise<MessageWithDeletion[]> {
    try {
      const stored = await AsyncStorage.getItem(SCHEDULED_DELETIONS_KEY);
      return stored ? JSON.parse(stored) : [];
    } catch (error) {
      console.error('Error getting scheduled deletions:', error);
      return [];
    }
  }

  private static async addScheduledDeletion(message: MessageWithDeletion): Promise<void> {
    try {
      const deletions = await this.getScheduledDeletions();
      const updated = [...deletions.filter(d => d.id !== message.id), message];
      await AsyncStorage.setItem(SCHEDULED_DELETIONS_KEY, JSON.stringify(updated));
    } catch (error) {
      console.error('Error adding scheduled deletion:', error);
      throw error;
    }
  }

  private static async removeScheduledDeletion(messageId: string): Promise<void> {
    try {
      const deletions = await this.getScheduledDeletions();
      const updated = deletions.filter(d => d.id !== messageId);
      await AsyncStorage.setItem(SCHEDULED_DELETIONS_KEY, JSON.stringify(updated));
    } catch (error) {
      console.error('Error removing scheduled deletion:', error);
      throw error;
    }
  }

  // Utility methods
  static formatDuration(duration: '24h' | '7d' | '30d' | '1y' | null): string {
    switch (duration) {
      case '24h':
        return '24 hours';
      case '7d':
        return '7 days';
      case '30d':
        return '30 days';
      case '1y':
        return '1 year';
      default:
        return 'Never';
    }
  }

  static getDurationOptions(): Array<{ label: string; value: '24h' | '7d' | '30d' | '1y' | null }> {
    return [
      { label: 'Never', value: null },
      { label: '24 hours', value: '24h' },
      { label: '7 days', value: '7d' },
      { label: '30 days', value: '30d' },
      { label: '1 year', value: '1y' },
    ];
  }

  // Background processing
  static startAutoDeletionService(): void {
    // Import and start the background service
    import('./backgroundService').then(({ backgroundService }) => {
      backgroundService.start();
    }).catch(error => {
      console.error('Error starting background service:', error);
    });
  }
} 