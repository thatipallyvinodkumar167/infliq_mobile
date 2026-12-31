import React, { useCallback } from 'react';
import { FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Image } from 'expo-image';
import type { StoryUser } from '../../data/stories';
import { useAuth } from '../../hooks/useAuth';
import { useStories } from '../../hooks/useStories';
import { fx, infliqFonts, useTheme } from '../../theme';
import { StoryTraySkeleton } from '../ui/Skeleton';
import { UserAvatar } from '../ui/UserAvatar';
import { StoryAvatar } from './StoryAvatar';

const STORY_ADD_ICON = require('../../assets/figma/feed/story-add-icon.svg');

interface Props {
  onAddStory: () => void;
  onOpenUserStory: (userId: string) => void;
}

export function StoryList({ onAddStory, onOpenUserStory }: Props) {
  const { theme } = useTheme();
  const { user: currentUser } = useAuth();
  const { orderedUsers, loading, isUserFullyViewed } = useStories();

  const myStoryUser = currentUser?.id ? orderedUsers.find((u) => u.userId === currentUser.id) : undefined;
  const otherUsers = currentUser?.id ? orderedUsers.filter((u) => u.userId !== currentUser.id) : orderedUsers;

  const renderHeader = useCallback(() => {
    return (
      <View style={styles.headerRow}>
        {myStoryUser ? (
          <TouchableOpacity
            activeOpacity={0.9}
            onPress={() => onOpenUserStory(myStoryUser.userId)}
            style={styles.story}
          >
            <Image
              source={myStoryUser.cardCover}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
              cachePolicy="memory-disk"
              transition={150}
            />
            <View style={{ position: 'absolute', left: fx(5.5), top: fx(6) }}>
              <StoryAvatar source={myStoryUser.avatar} viewed={isUserFullyViewed(myStoryUser)} size={fx(38)} />
            </View>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={onAddStory}
              hitSlop={6}
              accessibilityLabel="Add another story"
              style={{ position: 'absolute', right: fx(6), bottom: fx(6) }}
            >
              <Image source={STORY_ADD_ICON} style={{ width: fx(24), height: fx(24) }} />
            </TouchableOpacity>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            activeOpacity={0.9}
            onPress={onAddStory}
            style={[
              styles.addStory,
              {
                backgroundColor: theme.isDark ? theme.colors.surfaceCard : '#FFFFFF',
                borderColor: theme.isDark ? theme.colors.borderDefault : '#E4E4E4',
              },
            ]}
          >
            <View style={{ position: 'absolute', left: fx(17), top: fx(18) }}>
              <UserAvatar uri={currentUser?.avatar} size={fx(61)} />
            </View>
            <Image
              source={STORY_ADD_ICON}
              style={{ position: 'absolute', left: fx(35), top: fx(61), width: fx(26), height: fx(26) }}
            />
            <Text style={[styles.addStoryText, { color: theme.isDark ? theme.colors.textPrimary : '#000000' }]}>
              Add your’s
            </Text>
          </TouchableOpacity>
        )}
        {loading && otherUsers.length === 0 ? <StoryTraySkeleton count={3} /> : null}
      </View>
    );
  }, [myStoryUser, currentUser?.avatar, theme.isDark, theme.colors.surfaceCard, theme.colors.borderDefault, theme.colors.textPrimary, loading, otherUsers.length, isUserFullyViewed, onAddStory, onOpenUserStory]);

  const renderItem = useCallback(
    ({ item }: { item: StoryUser }) => {
      const viewed = isUserFullyViewed(item);
      return (
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={() => onOpenUserStory(item.userId)}
          style={styles.story}
        >
          <Image
            source={item.cardCover}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            cachePolicy="memory-disk"
            transition={150}
          />
          <View style={{ position: 'absolute', left: fx(5.5), top: fx(6) }}>
            <StoryAvatar source={item.avatar} viewed={viewed} size={fx(38)} />
          </View>
        </TouchableOpacity>
      );
    },
    [isUserFullyViewed, onOpenUserStory],
  );

  return (
    <FlatList
      horizontal
      nestedScrollEnabled
      data={otherUsers}
      keyExtractor={(item) => item.userId}
      renderItem={renderItem}
      ListHeaderComponent={renderHeader}
      showsHorizontalScrollIndicator={false}
      style={styles.scroll}
      contentContainerStyle={styles.scrollContent}
      initialNumToRender={4}
      maxToRenderPerBatch={3}
      windowSize={3}
      removeClippedSubviews
    />
  );
}

const styles = StyleSheet.create({
  scroll: {
    height: fx(137),
    width: '100%',
  },
  scrollContent: {
    gap: fx(8),
    paddingRight: fx(12),
    alignItems: 'flex-start',
  },
  headerRow: {
    flexDirection: 'row',
    gap: fx(8),
    alignItems: 'flex-start',
  },
  addStory: {
    width: fx(99),
    height: fx(128),
    borderRadius: fx(25),
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E4E4E4',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
  },
  addStoryText: {
    position: 'absolute',
    left: fx(14),
    top: fx(94),
    width: fx(71),
    textAlign: 'center',
    fontFamily: infliqFonts.regular,
    fontSize: fx(12.5),
    color: '#000000',
  },
  story: {
    width: fx(99),
    height: fx(128),
    borderRadius: fx(25),
    overflow: 'hidden',
    backgroundColor: '#D9D9D9',
  },
});
