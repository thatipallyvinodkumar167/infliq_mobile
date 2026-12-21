import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { ChevronRight } from 'lucide-react-native';
import { Group } from '../data/groups';
import { formatMemberCount } from '../data/groups';

interface CommunityCardProps {
  group: Group;
  onPress: (group: Group) => void;
}

const CommunityCard: React.FC<CommunityCardProps> = ({ group, onPress }) => {
  const IconComponent = group.icon;
  
  // Render icon component with proper error handling
  const renderIcon = () => {
    if (!IconComponent) {
      console.warn('No icon component for group:', group.name);
      return <View style={{ width: 28, height: 28 }} />;
    }
    
    try {
      // Check if it's a valid React component
      if (typeof IconComponent === 'function') {
        const Icon = IconComponent as React.ComponentType<{ size?: number; color?: string }>;
        return React.createElement(Icon, { size: 28, color: "#3b82f6" });
      }
      console.warn('Icon is not a function for group:', group.name);
      return <View style={{ width: 28, height: 28 }} />;
    } catch (error) {
      console.error('Error rendering icon for group:', group.name, error);
      return <View style={{ width: 28, height: 28 }} />;
    }
  };

  return (
    <Pressable
      style={({ pressed }) => [
        styles.card,
        pressed && styles.cardPressed
      ]}
      onPress={() => onPress(group)}
    >
      <View style={styles.iconContainer}>
        <View style={styles.iconWrapper}>
          {renderIcon()}
        </View>
      </View>
      
      <View style={styles.content}>
        <Text style={styles.groupName} numberOfLines={1}>
          {group.name}
        </Text>
        <Text style={styles.memberCount}>
          {formatMemberCount(group.members)} members
        </Text>
      </View>
      
      <View style={styles.arrowContainer}>
        <ChevronRight size={20} color="#999" />
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginHorizontal: 16,
    marginVertical: 6,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
    elevation: 5,
    borderWidth: 1,
    borderColor: '#f0f0f0',
  },
  cardPressed: {
    opacity: 0.7,
    backgroundColor: '#f8f9fa',
  },
  iconContainer: {
    marginRight: 16,
  },
  iconWrapper: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#f0f7ff',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e0f2fe',
  },
  content: {
    flex: 1,
  },
  groupName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
    marginBottom: 4,
  },
  memberCount: {
    fontSize: 14,
    color: '#666',
  },
  arrowContainer: {
    marginLeft: 12,
  },
});

export default CommunityCard;

