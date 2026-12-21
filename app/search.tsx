import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  ScrollView,
  Pressable,
  Dimensions,
  FlatList,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import {
  Search,
  X,
  ArrowLeft,
  User,
  Hash,
  MapPin,
  TrendingUp,
  Clock,
  ChevronRight,
} from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { searchAPI } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { useTranslation } from '../hooks/useTranslation';
import Animated, {
  FadeIn,
  SlideInRight,
  SlideOutLeft,
} from 'react-native-reanimated';

const { width } = Dimensions.get('window');

interface SearchResult {
  id: string;
  type: 'user' | 'post' | 'hashtag' | 'location';
  title: string;
  subtitle?: string;
  avatar?: string;
  image?: string;
  followers?: number;
  posts?: number;
}

export default function SearchScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [results, setResults] = useState<SearchResult[]>([]);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [trendingSearches, setTrendingSearches] = useState<string[]>([]);
  const searchInputRef = useRef<TextInput>(null);

  useEffect(() => {
    // Focus search input on mount
    searchInputRef.current?.focus();
    
    // Load recent searches
    loadRecentSearches();
    loadTrendingSearches();
  }, []);

  const loadRecentSearches = async () => {
    try {
      // TODO: Load from AsyncStorage or API
      const recent = ['Technology', 'AI', 'Climate Change'];
      setRecentSearches(recent);
    } catch (error) {
      console.error('Error loading recent searches:', error);
    }
  };

  const loadTrendingSearches = async () => {
    try {
      // TODO: Load from API
      const trending = ['#Web3', '#AI', '#ClimateAction', '#TechNews'];
      setTrendingSearches(trending);
    } catch (error) {
      console.error('Error loading trending searches:', error);
    }
  };

  const handleSearch = useCallback(async (query: string) => {
    if (!query.trim()) {
      setResults([]);
      return;
    }

    setIsSearching(true);
    try {
      // TODO: Replace with actual API call
      // const searchResults = await searchAPI.search(query);
      
      // Mock results for now
      const mockResults: SearchResult[] = [
        {
          id: '1',
          type: 'user',
          title: 'John Doe',
          subtitle: '@johndoe',
          avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?q=80&w=150',
          followers: 12500,
        },
        {
          id: '2',
          type: 'hashtag',
          title: '#Technology',
          subtitle: '125K posts',
        },
        {
          id: '3',
          type: 'post',
          title: 'Latest tech trends',
          subtitle: 'Posted by @techguru',
          image: 'https://images.unsplash.com/photo-1518770660439-4636190af475?q=80&w=400',
        },
        {
          id: '4',
          type: 'location',
          title: 'San Francisco, CA',
          subtitle: '1.2K posts',
        },
      ].filter(item => 
        item.title.toLowerCase().includes(query.toLowerCase()) ||
        item.subtitle?.toLowerCase().includes(query.toLowerCase())
      );

      setResults(mockResults);
      
      // Save to recent searches
      if (query.trim() && !recentSearches.includes(query.trim())) {
        setRecentSearches(prev => [query.trim(), ...prev.slice(0, 9)]);
      }
    } catch (error) {
      console.error('Error searching:', error);
    } finally {
      setIsSearching(false);
    }
  }, [recentSearches]);

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      handleSearch(searchQuery);
    }, 300); // Debounce search

    return () => clearTimeout(timeoutId);
  }, [searchQuery, handleSearch]);

  const handleResultPress = useCallback((result: SearchResult) => {
    switch (result.type) {
      case 'user':
        router.push(`/profile/${result.id}`);
        break;
      case 'hashtag':
        router.push(`/hashtag/${result.title.replace('#', '')}`);
        break;
      case 'post':
        router.push(`/post/${result.id}`);
        break;
      case 'location':
        router.push(`/location/${result.id}`);
        break;
    }
  }, [router]);

  const handleTrendingPress = useCallback((trend: string) => {
    setSearchQuery(trend);
    handleSearch(trend);
  }, [handleSearch]);

  const clearSearch = useCallback(() => {
    setSearchQuery('');
    setResults([]);
    searchInputRef.current?.focus();
  }, []);

  const renderResult = useCallback(({ item }: { item: SearchResult }) => {
    return (
      <Pressable
        style={styles.resultItem}
        onPress={() => handleResultPress(item)}
      >
        {item.type === 'user' && item.avatar && (
          <Image
            source={{ uri: item.avatar }}
            style={styles.resultAvatar}
            contentFit="cover"
          />
        )}
        {item.type === 'hashtag' && (
          <View style={styles.hashtagIcon}>
            <Hash size={20} color="#3B82F6" />
          </View>
        )}
        {item.type === 'location' && (
          <View style={styles.locationIcon}>
            <MapPin size={20} color="#10B981" />
          </View>
        )}
        {item.type === 'post' && item.image && (
          <Image
            source={{ uri: item.image }}
            style={styles.resultImage}
            contentFit="cover"
          />
        )}
        <View style={styles.resultContent}>
          <Text style={styles.resultTitle} numberOfLines={1}>
            {item.title}
          </Text>
          {item.subtitle && (
            <Text style={styles.resultSubtitle} numberOfLines={1}>
              {item.subtitle}
            </Text>
          )}
          {item.followers && (
            <Text style={styles.resultMeta}>
              {item.followers.toLocaleString()} followers
            </Text>
          )}
        </View>
        <ChevronRight size={20} color="#999" />
      </Pressable>
    );
  }, [handleResultPress]);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header - Simplified, no back button */}
      <View style={styles.header}>
        <View style={styles.searchContainer}>
          <Search size={20} color="#999" style={styles.searchIcon} />
          <TextInput
            ref={searchInputRef}
            style={styles.searchInput}
            placeholder={t('search.placeholder')}
            placeholderTextColor="#999"
            value={searchQuery}
            onChangeText={setSearchQuery}
            autoFocus
            returnKeyType="search"
          />
          {searchQuery.length > 0 && (
            <Pressable onPress={clearSearch} style={styles.clearButton}>
              <X size={18} color="#999" />
            </Pressable>
          )}
        </View>
        <Pressable
          onPress={() => router.back()}
          style={styles.cancelButton}
        >
          <Text style={styles.cancelText}>{t('common.cancel')}</Text>
        </Pressable>
      </View>

      {/* Content */}
      {isSearching ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#3B82F6" />
        </View>
      ) : searchQuery.length > 0 ? (
        <FlatList
          data={results}
          renderItem={renderResult}
          keyExtractor={(item) => item.id}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Search size={48} color="#ccc" />
              <Text style={styles.emptyText}>{t('search.noResults')}</Text>
              <Text style={styles.emptySubtext}>
                {t('search.tryDifferent')}
              </Text>
            </View>
          }
          contentContainerStyle={styles.resultsList}
        />
      ) : (
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Recent Searches */}
          {recentSearches.length > 0 && (
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Clock size={18} color="#666" />
                <Text style={styles.sectionTitle}>{t('search.recentSearches')}</Text>
              </View>
              {recentSearches.map((search, index) => (
                <Pressable
                  key={index}
                  style={styles.recentItem}
                  onPress={() => handleTrendingPress(search)}
                >
                  <Clock size={16} color="#999" />
                  <Text style={styles.recentText}>{search}</Text>
                </Pressable>
              ))}
            </View>
          )}

          {/* Trending Searches */}
          {trendingSearches.length > 0 && (
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <TrendingUp size={18} color="#666" />
                <Text style={styles.sectionTitle}>{t('search.trending')}</Text>
              </View>
              {trendingSearches.map((trend, index) => (
                <Pressable
                  key={index}
                  style={styles.trendingItem}
                  onPress={() => handleTrendingPress(trend)}
                >
                  <Hash size={16} color="#3B82F6" />
                  <Text style={styles.trendingText}>{trend}</Text>
                </Pressable>
              ))}
            </View>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
    gap: 12,
  },
  cancelButton: {
    paddingVertical: 8,
    paddingLeft: 8,
  },
  cancelText: {
    fontSize: 16,
    color: '#3B82F6',
    fontWeight: '500',
  },
  searchContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
    borderRadius: 20,
    paddingHorizontal: 12,
    height: 40,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: '#000',
    padding: 0,
  },
  clearButton: {
    padding: 4,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  resultsList: {
    padding: 16,
  },
  resultItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
    gap: 12,
  },
  resultAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  hashtagIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#eff6ff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  locationIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#ecfdf5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  resultImage: {
    width: 48,
    height: 48,
    borderRadius: 8,
  },
  resultContent: {
    flex: 1,
  },
  resultTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
    marginBottom: 4,
  },
  resultSubtitle: {
    fontSize: 14,
    color: '#666',
    marginBottom: 2,
  },
  resultMeta: {
    fontSize: 12,
    color: '#999',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 80,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#666',
    marginTop: 16,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#999',
    marginTop: 8,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
  },
  section: {
    marginBottom: 32,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#000',
  },
  recentItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    marginBottom: 8,
    gap: 12,
  },
  recentText: {
    flex: 1,
    fontSize: 16,
    color: '#000',
  },
  trendingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    marginBottom: 8,
    gap: 12,
  },
  trendingText: {
    flex: 1,
    fontSize: 16,
    fontWeight: '500',
    color: '#3B82F6',
  },
});

