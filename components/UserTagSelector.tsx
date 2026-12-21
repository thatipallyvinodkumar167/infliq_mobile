import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  FlatList,
  Image,
  Alert,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { X, Search, Users, Star, Building, Briefcase, UserCheck } from 'lucide-react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

export interface TaggedUser {
  id: string;
  username: string;
  name: string;
  avatar: string;
  type: 'friend' | 'celebrity' | 'business' | 'entrepreneur' | 'politician';
  followers?: number;
  isVerified?: boolean;
}

interface UserTagSelectorProps {
  visible: boolean;
  onClose: () => void;
  onSelectUser: (user: TaggedUser) => void;
  excludeUsers?: string[]; // User IDs to exclude from results
}

export default function UserTagSelector({
  visible,
  onClose,
  onSelectUser,
  excludeUsers = [],
}: UserTagSelectorProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [users, setUsers] = useState<TaggedUser[]>([]);
  const [filteredUsers, setFilteredUsers] = useState<TaggedUser[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  // Animation values
  const slideAnimation = useSharedValue(0);
  const fadeAnimation = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      slideAnimation.value = withSpring(1);
      fadeAnimation.value = withTiming(1, { duration: 300 });
      loadUsers();
    } else {
      slideAnimation.value = withTiming(0);
      fadeAnimation.value = withTiming(0, { duration: 200 });
    }
  }, [visible]);

  useEffect(() => {
    filterUsers();
  }, [searchQuery, selectedCategory, users]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: slideAnimation.value * 50 }],
    opacity: fadeAnimation.value,
  }));

  const loadUsers = async () => {
    setIsLoading(true);
    try {
      // Simulate API call - replace with actual API
      const mockUsers: TaggedUser[] = [
        // Friends
        {
          id: '1',
          username: 'john_doe',
          name: 'John Doe',
          avatar: 'https://via.placeholder.com/50',
          type: 'friend',
          followers: 150,
        },
        {
          id: '2',
          username: 'jane_smith',
          name: 'Jane Smith',
          avatar: 'https://via.placeholder.com/50',
          type: 'friend',
          followers: 89,
        },
        // Celebrities
        {
          id: '3',
          username: 'elon_musk',
          name: 'Elon Musk',
          avatar: 'https://via.placeholder.com/50',
          type: 'celebrity',
          followers: 50000000,
          isVerified: true,
        },
        {
          id: '4',
          username: 'oprah',
          name: 'Oprah Winfrey',
          avatar: 'https://via.placeholder.com/50',
          type: 'celebrity',
          followers: 25000000,
          isVerified: true,
        },
        // Businesses
        {
          id: '5',
          username: 'apple',
          name: 'Apple Inc.',
          avatar: 'https://via.placeholder.com/50',
          type: 'business',
          followers: 15000000,
          isVerified: true,
        },
        {
          id: '6',
          username: 'nike',
          name: 'Nike',
          avatar: 'https://via.placeholder.com/50',
          type: 'business',
          followers: 8000000,
          isVerified: true,
        },
        // Entrepreneurs
        {
          id: '7',
          username: 'gary_vee',
          name: 'Gary Vaynerchuk',
          avatar: 'https://via.placeholder.com/50',
          type: 'entrepreneur',
          followers: 5000000,
          isVerified: true,
        },
        {
          id: '8',
          username: 'tim_ferriss',
          name: 'Tim Ferriss',
          avatar: 'https://via.placeholder.com/50',
          type: 'entrepreneur',
          followers: 2000000,
          isVerified: true,
        },
        // Politicians
        {
          id: '9',
          username: 'barack_obama',
          name: 'Barack Obama',
          avatar: 'https://via.placeholder.com/50',
          type: 'politician',
          followers: 30000000,
          isVerified: true,
        },
        {
          id: '10',
          username: 'kamala_harris',
          name: 'Kamala Harris',
          avatar: 'https://via.placeholder.com/50',
          type: 'politician',
          followers: 5000000,
          isVerified: true,
        },
      ];

      // Filter out excluded users
      const filteredMockUsers = mockUsers.filter(user => !excludeUsers.includes(user.id));
      setUsers(filteredMockUsers);
    } catch (error) {
      Alert.alert('Error', 'Failed to load users');
    } finally {
      setIsLoading(false);
    }
  };

  const filterUsers = () => {
    let filtered = users;

    // Filter by category
    if (selectedCategory !== 'all') {
      filtered = filtered.filter(user => user.type === selectedCategory);
    }

    // Filter by search query
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(user =>
        user.name.toLowerCase().includes(query) ||
        user.username.toLowerCase().includes(query)
      );
    }

    setFilteredUsers(filtered);
  };

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'all': return <Users size={16} color="#6B7280" />;
      case 'friend': return <UserCheck size={16} color="#3B82F6" />;
      case 'celebrity': return <Star size={16} color="#F59E0B" />;
      case 'business': return <Building size={16} color="#10B981" />;
      case 'entrepreneur': return <Briefcase size={16} color="#8B5CF6" />;
      case 'politician': return <Star size={16} color="#EF4444" />;
      default: return <Users size={16} color="#6B7280" />;
    }
  };

  const getCategoryColor = (category: string) => {
    switch (category) {
      case 'all': return '#6B7280';
      case 'friend': return '#3B82F6';
      case 'celebrity': return '#F59E0B';
      case 'business': return '#10B981';
      case 'entrepreneur': return '#8B5CF6';
      case 'politician': return '#EF4444';
      default: return '#6B7280';
    }
  };

  const formatFollowers = (count: number) => {
    if (count >= 1000000) {
      return `${(count / 1000000).toFixed(1)}M`;
    } else if (count >= 1000) {
      return `${(count / 1000).toFixed(1)}K`;
    }
    return count.toString();
  };

  const renderUser = ({ item }: { item: TaggedUser }) => (
    <TouchableOpacity
      style={styles.userItem}
      onPress={() => onSelectUser(item)}
    >
      <Image source={{ uri: item.avatar }} style={styles.userAvatar} />
      <View style={styles.userInfo}>
        <View style={styles.userNameContainer}>
          <Text style={styles.userName}>{item.name}</Text>
          {item.isVerified && (
            <View style={styles.verifiedBadge}>
              <Star size={12} color="#3B82F6" fill="#3B82F6" />
            </View>
          )}
        </View>
        <Text style={styles.userUsername}>@{item.username}</Text>
        {item.followers && (
          <Text style={styles.userFollowers}>
            {formatFollowers(item.followers)} followers
          </Text>
        )}
      </View>
      <View style={[styles.userTypeBadge, { backgroundColor: getCategoryColor(item.type) + '20' }]}>
        <Text style={[styles.userTypeText, { color: getCategoryColor(item.type) }]}>
          {item.type.charAt(0).toUpperCase() + item.type.slice(1)}
        </Text>
      </View>
    </TouchableOpacity>
  );

  if (!visible) return null;

  return (
    <View style={styles.overlay}>
      <Animated.View style={[styles.container, animatedStyle]}>
        <SafeAreaView style={styles.safeArea}>
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.headerTitle}>Tag Users</Text>
            <TouchableOpacity style={styles.closeButton} onPress={onClose}>
              <X size={24} color="#6B7280" />
            </TouchableOpacity>
          </View>

          {/* Search */}
          <View style={styles.searchContainer}>
            <Search size={20} color="#6B7280" style={styles.searchIcon} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search users..."
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholderTextColor="#9CA3AF"
            />
          </View>

          {/* Categories */}
          <View style={styles.categoriesContainer}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {[
                { key: 'all', label: 'All' },
                { key: 'friend', label: 'Friends' },
                { key: 'celebrity', label: 'Celebrities' },
                { key: 'business', label: 'Businesses' },
                { key: 'entrepreneur', label: 'Entrepreneurs' },
                { key: 'politician', label: 'Politicians' },
              ].map((category) => (
                <TouchableOpacity
                  key={category.key}
                  style={[
                    styles.categoryButton,
                    selectedCategory === category.key && {
                      backgroundColor: getCategoryColor(category.key),
                      borderColor: getCategoryColor(category.key),
                    },
                  ]}
                  onPress={() => setSelectedCategory(category.key)}
                >
                  {getCategoryIcon(category.key)}
                  <Text
                    style={[
                      styles.categoryText,
                      selectedCategory === category.key && styles.categoryTextActive,
                    ]}
                  >
                    {category.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

          {/* Users List */}
          <FlatList
            data={filteredUsers}
            renderItem={renderUser}
            keyExtractor={(item) => item.id}
            style={styles.usersList}
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <Text style={styles.emptyText}>
                  {isLoading ? 'Loading users...' : 'No users found'}
                </Text>
              </View>
            }
          />
        </SafeAreaView>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    zIndex: 1000,
  },
  container: {
    flex: 1,
    backgroundColor: 'white',
    marginTop: 100,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
  },
  safeArea: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1F2937',
  },
  closeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F3F4F6',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    marginHorizontal: 20,
    marginVertical: 16,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  searchIcon: {
    marginRight: 12,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 16,
    color: '#1F2937',
  },
  categoriesContainer: {
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  categoryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: 'white',
    marginRight: 8,
    gap: 6,
  },
  categoryText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#6B7280',
  },
  categoryTextActive: {
    color: 'white',
  },
  usersList: {
    flex: 1,
    paddingHorizontal: 20,
  },
  userItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: 'white',
    borderRadius: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  userAvatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    marginRight: 12,
  },
  userInfo: {
    flex: 1,
  },
  userNameContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 2,
  },
  userName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
  },
  verifiedBadge: {
    marginLeft: 6,
  },
  userUsername: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 2,
  },
  userFollowers: {
    fontSize: 12,
    color: '#9CA3AF',
  },
  userTypeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  userTypeText: {
    fontSize: 12,
    fontWeight: '500',
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyText: {
    fontSize: 16,
    color: '#6B7280',
  },
});
