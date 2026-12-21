import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { Bell, Search } from 'lucide-react-native';
import { NotificationModal } from './NotificationModal';
import { useTranslation } from '../hooks/useTranslation';

interface HeaderProps {
  title?: string;
  onSearchPress?: () => void;
}

const Header = ({ title, onSearchPress }: HeaderProps) => {
  const { t } = useTranslation();
  const displayTitle = title || 'Infliq';
  const router = useRouter();
  const [showNotifications, setShowNotifications] = useState(false);

  const handleNotificationsPress = () => {
    setShowNotifications(true);
    // Navigate to notifications or show notifications
    console.log('Notifications pressed');
    // You can add navigation to notifications screen here
    // router.push('/notifications');
  };

  const handleSearchPress = () => {
    if (onSearchPress) {
      onSearchPress();
    } else {
      // Default search behavior - navigate to search screen
      router.push({ pathname: '/search' as any });
    }
  };

  return (
    <>
    <View style={styles.container}>
        <TouchableOpacity onPress={handleNotificationsPress} style={styles.iconButton}>
          <Bell size={24} color="#000" />
      </TouchableOpacity>
      
      <Text style={styles.title}>{title}</Text>
      
      <TouchableOpacity onPress={handleSearchPress} style={styles.iconButton}>
        <Search size={24} color="#000" />
      </TouchableOpacity>
    </View>
      
      <NotificationModal
        visible={showNotifications}
        onClose={() => setShowNotifications(false)}
      />
    </>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#fff',
    borderBottomWidth: 0,
  },
  iconButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 20,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: '#000',
  },
});

export default Header;
