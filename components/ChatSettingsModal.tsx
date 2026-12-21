import React, { useState, useEffect, forwardRef, useImperativeHandle } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Switch,
  Pressable,
  Alert,
  ActivityIndicator,
  ScrollView,
  TextInput,
} from 'react-native';
import {
  BottomSheetModal,
  BottomSheetBackdrop,
  BottomSheetBackdropProps,
} from '@gorhom/bottom-sheet';
import {
  Shield,
  Clock,
  Check,
  X,
  Info,
  Car,
  Moon,
  Briefcase,
  Settings,
  Plus,
  Bell,
  MessageSquare,
  Eye,
  AlertTriangle,
} from 'lucide-react-native';
import { ChatSecurityService, ChatSettings, FocusMode } from '../services/chatSecurity';

interface ChatSettingsModalProps {
  chatId: string;
  onSettingsChange?: (settings: ChatSettings) => void;
}

export interface ChatSettingsModalRef {
  present: () => void;
  dismiss: () => void;
}

const ChatSettingsModal = forwardRef<ChatSettingsModalRef, ChatSettingsModalProps>(
  ({ chatId, onSettingsChange }, ref) => {
    const [settings, setSettings] = useState<ChatSettings>({
      focusMode: null,
      autoDeleteDuration: null,
    });
    const [isLoading, setIsLoading] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [availableFocusModes, setAvailableFocusModes] = useState<FocusMode[]>([]);
    const [showCustomModeForm, setShowCustomModeForm] = useState(false);
    const [customModeName, setCustomModeName] = useState('');
    const [customModeMessage, setCustomModeMessage] = useState('');

    const bottomSheetRef = React.useRef<BottomSheetModal>(null);
    const snapPoints = React.useMemo(() => ['25%', '50%', '90%'], []);

    useImperativeHandle(ref, () => ({
      present: () => bottomSheetRef.current?.present(),
      dismiss: () => bottomSheetRef.current?.dismiss(),
    }));

    useEffect(() => {
      loadSettings();
    }, [chatId]);

    const loadSettings = async () => {
      try {
        setIsLoading(true);
        const focusMode = await ChatSecurityService.getFocusMode(chatId);
        const autoDeleteDuration = await ChatSecurityService.getAutoDeleteDuration(chatId);
        const defaultModes = ChatSecurityService.getDefaultFocusModes();
        
        setSettings({
          focusMode,
          autoDeleteDuration,
        });
        setAvailableFocusModes(defaultModes);
      } catch (error) {
        console.error('Error loading settings:', error);
        Alert.alert('Error', 'Failed to load chat settings');
      } finally {
        setIsLoading(false);
      }
    };

    const handleFocusModeToggle = async (focusModeId: string) => {
      try {
        setIsSaving(true);
        await ChatSecurityService.toggleFocusMode(chatId, focusModeId);
        const updatedFocusMode = await ChatSecurityService.getFocusMode(chatId);
        setSettings(prev => ({ ...prev, focusMode: updatedFocusMode }));
        onSettingsChange?.(settings);
        Alert.alert(
          'Focus Mode Updated',
          updatedFocusMode?.isActive 
            ? `${updatedFocusMode.name} is now active`
            : 'Focus mode has been deactivated'
        );
      } catch (error) {
        console.error('Error toggling focus mode:', error);
        Alert.alert('Error', 'Failed to update focus mode');
      } finally {
        setIsSaving(false);
      }
    };

    const handleCreateCustomMode = async () => {
      if (!customModeName.trim()) {
        Alert.alert('Error', 'Please enter a name for your custom mode');
        return;
      }

      try {
        setIsSaving(true);
        const customMode: FocusMode = {
          id: `custom_${Date.now()}`,
          name: customModeName,
          icon: '⚙️',
          color: '#8B5CF6',
          isActive: false,
          settings: {
            blockNotifications: false,
            autoReply: true,
            autoReplyMessage: customModeMessage || `I'm currently in ${customModeName} mode.`,
            showStatus: true,
            allowUrgentMessages: true,
          },
        };

        await ChatSecurityService.setFocusMode(chatId, customMode);
        setSettings(prev => ({ ...prev, focusMode: customMode }));
        setAvailableFocusModes(prev => [...prev, customMode]);
        setShowCustomModeForm(false);
        setCustomModeName('');
        setCustomModeMessage('');
        Alert.alert('Success', 'Custom focus mode created successfully');
      } catch (error) {
        console.error('Error creating custom mode:', error);
        Alert.alert('Error', 'Failed to create custom focus mode');
      } finally {
        setIsSaving(false);
      }
    };

    const getFocusModeIcon = (modeId: string) => {
      switch (modeId) {
        case 'driving': return <Car size={20} color="#10B981" />;
        case 'sleep': return <Moon size={20} color="#3B82F6" />;
        case 'work': return <Briefcase size={20} color="#F59E0B" />;
        case 'custom': return <Settings size={20} color="#8B5CF6" />;
        default: return <Settings size={20} color="#666" />;
      }
    };

    const handleAutoDeleteChange = async (duration: '24h' | '7d' | '30d' | '1y' | null) => {
      try {
        setIsSaving(true);
        await ChatSecurityService.setAutoDeleteDuration(chatId, duration);
        setSettings(prev => ({ ...prev, autoDeleteDuration: duration }));
        onSettingsChange?.({ ...settings, autoDeleteDuration: duration });
        
        if (duration) {
          Alert.alert(
            'Auto-Delete Enabled',
            `New messages will automatically delete after ${ChatSecurityService.formatDuration(duration).toLowerCase()}. This setting applies to both participants.`,
            [{ text: 'OK', style: 'default' }]
          );
        }
      } catch (error) {
        console.error('Error setting auto-delete duration:', error);
        Alert.alert('Error', 'Failed to update auto-delete settings');
      } finally {
        setIsSaving(false);
      }
    };

    const renderBackdrop = React.useCallback(
      (props: BottomSheetBackdropProps) => (
        <BottomSheetBackdrop
          {...props}
          disappearsOnIndex={-1}
          appearsOnIndex={0}
          opacity={0.5}
        />
      ),
      []
    );

    const durationOptions = ChatSecurityService.getDurationOptions();

    if (isLoading) {
      return (
        <BottomSheetModal
          ref={bottomSheetRef}
          snapPoints={snapPoints}
          backdropComponent={renderBackdrop}
          handleIndicatorStyle={{ backgroundColor: '#E5E5E5' }}
          enablePanDownToClose={true}
          index={2}
        >
          <View style={styles.container}>
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#3b82f6" />
              <Text style={styles.loadingText}>Loading settings...</Text>
            </View>
          </View>
        </BottomSheetModal>
      );
    }

    return (
      <BottomSheetModal
        ref={bottomSheetRef}
        snapPoints={snapPoints}
        backdropComponent={renderBackdrop}
        handleIndicatorStyle={{ backgroundColor: '#E5E5E5' }}
        enablePanDownToClose={true}
        index={2}
      >
        <View style={styles.container}>
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.title}>Chat Settings</Text>
            <Pressable
              style={styles.closeButton}
              onPress={() => bottomSheetRef.current?.dismiss()}
            >
              <X size={24} color="#666" />
            </Pressable>
          </View>

          {/* Settings Content */}
          <ScrollView 
            style={styles.content} 
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
          >
            {/* Focus Modes */}
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Bell size={24} color="#3b82f6" />
                <Text style={styles.sectionTitle}>Focus Modes</Text>
              </View>
              
              <Text style={styles.sectionDescription}>
                Set your availability status and manage notifications
              </Text>

              {/* Available Focus Modes */}
              {availableFocusModes.map((mode) => (
                <View key={mode.id} style={styles.focusModeItem}>
                  <View style={styles.focusModeLeft}>
                    <View style={[styles.focusModeIcon, { backgroundColor: mode.color }]}>
                      {getFocusModeIcon(mode.id)}
                    </View>
                    <View style={styles.focusModeInfo}>
                      <Text style={styles.focusModeName}>{mode.name}</Text>
                      <Text style={styles.focusModeDescription}>
                        {mode.settings.autoReply ? 'Auto-reply enabled' : 'No auto-reply'}
                        {mode.settings.blockNotifications ? ' • Notifications blocked' : ''}
                      </Text>
                    </View>
                  </View>
                  <Switch
                    value={settings.focusMode?.id === mode.id && settings.focusMode?.isActive}
                    onValueChange={() => handleFocusModeToggle(mode.id)}
                    trackColor={{ false: '#E5E7EB', true: mode.color }}
                    thumbColor="#fff"
                  />
                </View>
              ))}

              {/* Add Custom Mode Button */}
              <Pressable 
                style={styles.addCustomModeButton}
                onPress={() => setShowCustomModeForm(true)}
              >
                <Plus size={20} color="#3b82f6" />
                <Text style={styles.addCustomModeText}>Add Custom Mode</Text>
              </Pressable>

              {/* Custom Mode Form */}
              {showCustomModeForm && (
                <View style={styles.customModeForm}>
                  <Text style={styles.formTitle}>Create Custom Focus Mode</Text>
                  
                  <View style={styles.inputGroup}>
                    <Text style={styles.inputLabel}>Mode Name</Text>
                    <TextInput
                      style={styles.textInput}
                      value={customModeName}
                      onChangeText={setCustomModeName}
                      placeholder="e.g., Study Mode, Meeting Mode"
                      placeholderTextColor="#999"
                    />
                  </View>

                  <View style={styles.inputGroup}>
                    <Text style={styles.inputLabel}>Auto-Reply Message (Optional)</Text>
                    <TextInput
                      style={[styles.textInput, styles.multilineInput]}
                      value={customModeMessage}
                      onChangeText={setCustomModeMessage}
                      placeholder="Custom message to send when in this mode"
                      placeholderTextColor="#999"
                      multiline
                      numberOfLines={3}
                    />
                  </View>

                  <View style={styles.formActions}>
                    <Pressable 
                      style={styles.cancelButton}
                      onPress={() => {
                        setShowCustomModeForm(false);
                        setCustomModeName('');
                        setCustomModeMessage('');
                      }}
                    >
                      <Text style={styles.cancelButtonText}>Cancel</Text>
                    </Pressable>
                    <Pressable 
                      style={styles.createButton}
                      onPress={handleCreateCustomMode}
                      disabled={isSaving}
                    >
                      <Text style={styles.createButtonText}>
                        {isSaving ? 'Creating...' : 'Create Mode'}
                      </Text>
                    </Pressable>
                  </View>
                </View>
              )}

              {/* Active Focus Mode Info */}
              {settings.focusMode?.isActive && (
                <View style={styles.activeModeInfo}>
                  <View style={styles.activeModeHeader}>
                    <Eye size={16} color="#3b82f6" />
                    <Text style={styles.activeModeTitle}>Active Focus Mode</Text>
                  </View>
                  <Text style={styles.activeModeText}>
                    {settings.focusMode.name} is currently active. 
                    {settings.focusMode.settings.showStatus && ' Your status is visible to others.'}
                  </Text>
                  {settings.focusMode.settings.autoReply && (
                    <Text style={styles.autoReplyText}>
                      Auto-reply: "{settings.focusMode.settings.autoReplyMessage}"
                    </Text>
                  )}
                </View>
              )}
            </View>

            {/* Auto-Delete Messages */}
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Clock size={24} color="#3b82f6" />
                <Text style={styles.sectionTitle}>Auto-Delete Messages</Text>
              </View>

              <Text style={styles.sectionDescription}>
                Set messages to automatically delete after a certain time period
              </Text>

              <View style={styles.durationOptions}>
                {durationOptions.map((option) => (
                  <Pressable
                    key={option.value || 'never'}
                    style={[
                      styles.durationOption,
                      settings.autoDeleteDuration === option.value && styles.selectedOption,
                    ]}
                    onPress={() => handleAutoDeleteChange(option.value)}
                    disabled={isSaving}
                  >
                    <Text
                      style={[
                        styles.durationText,
                        settings.autoDeleteDuration === option.value && styles.selectedText,
                      ]}
                    >
                      {option.label}
                    </Text>
                    {settings.autoDeleteDuration === option.value && (
                      <Check size={20} color="#3b82f6" />
                    )}
                  </Pressable>
                ))}
              </View>

              {isSaving && (
                <View style={styles.savingIndicator}>
                  <ActivityIndicator size="small" color="#3b82f6" />
                  <Text style={styles.savingText}>Updating settings...</Text>
                </View>
              )}

              <View style={styles.infoBox}>
                <Info size={16} color="#3b82f6" />
                <Text style={styles.infoText}>
                  Auto-delete only applies to new messages. Existing messages won't be affected.
                </Text>
              </View>
            </View>
          </ScrollView>
        </View>
      </BottomSheetModal>
    );
  }
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  title: {
    fontSize: 20,
    fontWeight: '600',
    color: '#000',
  },
  closeButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 40,
  },
  section: {
    marginBottom: 32,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#000',
    marginLeft: 12,
  },
  sectionDescription: {
    fontSize: 14,
    color: '#666',
    marginBottom: 16,
    lineHeight: 20,
  },
  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 16,
    paddingHorizontal: 16,
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    marginBottom: 12,
  },
  settingLeft: {
    flex: 1,
    marginRight: 16,
  },
  settingTitle: {
    fontSize: 16,
    fontWeight: '500',
    color: '#000',
    marginBottom: 4,
  },
  settingDescription: {
    fontSize: 14,
    color: '#666',
    lineHeight: 18,
  },
  durationOptions: {
    gap: 8,
  },
  durationOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 16,
    paddingHorizontal: 16,
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  selectedOption: {
    backgroundColor: '#eff6ff',
    borderColor: '#3b82f6',
  },
  durationText: {
    fontSize: 16,
    color: '#000',
    fontWeight: '500',
  },
  selectedText: {
    color: '#3b82f6',
    fontWeight: '600',
  },
  savingIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    gap: 8,
  },
  savingText: {
    fontSize: 14,
    color: '#3b82f6',
  },
  infoBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#eff6ff',
    padding: 12,
    borderRadius: 8,
    marginTop: 12,
    gap: 8,
  },
  infoText: {
    flex: 1,
    fontSize: 13,
    color: '#3b82f6',
    lineHeight: 18,
  },
  testButton: {
    backgroundColor: '#3b82f6',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
    marginTop: 12,
    alignItems: 'center',
  },
  testButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '500',
  },
  // Focus Mode Styles
  focusModeItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 16,
    paddingHorizontal: 16,
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    marginBottom: 12,
  },
  focusModeLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  focusModeIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  focusModeInfo: {
    flex: 1,
  },
  focusModeName: {
    fontSize: 16,
    fontWeight: '500',
    color: '#000',
    marginBottom: 4,
  },
  focusModeDescription: {
    fontSize: 14,
    color: '#666',
    lineHeight: 18,
  },
  addCustomModeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    paddingHorizontal: 16,
    backgroundColor: '#f0f9ff',
    borderRadius: 12,
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#3b82f6',
    borderStyle: 'dashed',
  },
  addCustomModeText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#3b82f6',
    marginLeft: 8,
  },
  customModeForm: {
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    padding: 16,
    marginTop: 12,
  },
  formTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#000',
    marginBottom: 16,
  },
  inputGroup: {
    marginBottom: 16,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#333',
    marginBottom: 8,
  },
  textInput: {
    backgroundColor: '#fff',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 16,
    color: '#000',
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  multilineInput: {
    height: 80,
    textAlignVertical: 'top',
  },
  formActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  cancelButton: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: '#f3f4f6',
    borderRadius: 8,
    marginRight: 8,
    alignItems: 'center',
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#666',
  },
  createButton: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: '#3b82f6',
    borderRadius: 8,
    marginLeft: 8,
    alignItems: 'center',
  },
  createButtonText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#fff',
  },
  activeModeInfo: {
    backgroundColor: '#eff6ff',
    borderRadius: 8,
    padding: 12,
    marginTop: 12,
  },
  activeModeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  activeModeTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#3b82f6',
    marginLeft: 8,
  },
  activeModeText: {
    fontSize: 14,
    color: '#3b82f6',
    lineHeight: 18,
    marginBottom: 4,
  },
  autoReplyText: {
    fontSize: 13,
    color: '#1d4ed8',
    fontStyle: 'italic',
  },
});

ChatSettingsModal.displayName = 'ChatSettingsModal';

export default ChatSettingsModal; 