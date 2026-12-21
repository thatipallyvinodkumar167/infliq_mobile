import { AppState, AppStateStatus } from 'react-native';
import { ChatSecurityService } from './chatSecurity';

class BackgroundService {
  private intervalId: any = null;
  private isRunning = false;
  private appStateListener: any = null;

  start() {
    if (this.isRunning) {
      return;
    }

    this.isRunning = true;
    console.log('🔄 Background auto-deletion service started');

    // Process deletions every minute
    this.intervalId = setInterval(async () => {
      try {
        await ChatSecurityService.processScheduledDeletions();
      } catch (error) {
        console.error('Background deletion error:', error);
      }
    }, 60000); // 1 minute

    // Also listen to app state changes
    this.appStateListener = AppState.addEventListener('change', this.handleAppStateChange);
  }

  stop() {
    if (!this.isRunning) {
      return;
    }

    this.isRunning = false;
    console.log('⏹️ Background auto-deletion service stopped');

    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }

    if (this.appStateListener) {
      this.appStateListener.remove();
      this.appStateListener = null;
    }
  }

  private handleAppStateChange = (nextAppState: AppStateStatus) => {
    if (nextAppState === 'active') {
      // When app becomes active, check for any pending deletions
      ChatSecurityService.processScheduledDeletions().catch(error => {
        console.error('Error processing deletions on app activate:', error);
      });
    }
  };

  isServiceRunning() {
    return this.isRunning;
  }
}

export const backgroundService = new BackgroundService(); 