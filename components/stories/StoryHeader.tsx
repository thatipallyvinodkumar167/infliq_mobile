import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image, type ImageSource } from 'expo-image';
import { MoreVertical, Pause, Play, Volume2, VolumeX, X } from 'lucide-react-native';
import { infliqFonts } from '../../theme';
import { UserAvatar } from '../ui/UserAvatar';

interface Props {
  avatar?: ImageSource | null;
  username: string;
  timestamp: string;
  paused: boolean;
  isVideo: boolean;
  muted: boolean;
  showFollow?: boolean;
  isFollowing?: boolean;
  onToggleFollow?: () => void;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onClose: () => void;
  onOpenProfile?: () => void;
  onMore?: () => void;
}

export function StoryHeader({
  avatar,
  username,
  timestamp,
  paused,
  isVideo,
  muted,
  showFollow = false,
  isFollowing = false,
  onToggleFollow,
  onTogglePause,
  onToggleMute,
  onClose,
  onOpenProfile,
  onMore,
}: Props) {
  return (
    <View style={styles.row}>
      <View style={styles.leftWrap}>
        <Pressable onPress={onOpenProfile} style={styles.left} hitSlop={8}>
          {avatar ? (
            <Image source={avatar} style={styles.avatar} contentFit="cover" />
          ) : (
            <UserAvatar uri={null} size={34} />
          )}
          <Text style={styles.username} numberOfLines={1}>{username}</Text>
          <Text style={styles.time}>{timestamp}</Text>
        </Pressable>

        {showFollow && onToggleFollow ? (
          <Pressable
            onPress={onToggleFollow}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={isFollowing ? 'Following' : 'Follow'}
            style={[styles.followBtn, isFollowing && styles.followingBtn]}
          >
            <Text style={styles.followText}>{isFollowing ? 'Following' : 'Follow'}</Text>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.actions}>
        {isVideo && (
          <Pressable onPress={onToggleMute} hitSlop={10} style={styles.iconBtn} accessibilityLabel="Toggle mute">
            {muted ? <VolumeX size={18} color="#FFFFFF" /> : <Volume2 size={18} color="#FFFFFF" />}
          </Pressable>
        )}
        <Pressable onPress={onTogglePause} hitSlop={10} style={styles.iconBtn} accessibilityLabel="Pause or play">
          {paused ? <Play size={18} color="#FFFFFF" /> : <Pause size={18} color="#FFFFFF" />}
        </Pressable>
        {onMore ? (
          <Pressable onPress={onMore} hitSlop={10} style={styles.iconBtn} accessibilityLabel="More options">
            <MoreVertical size={19} color="#FFFFFF" />
          </Pressable>
        ) : null}
        <Pressable onPress={onClose} hitSlop={10} style={styles.iconBtn} accessibilityLabel="Close stories">
          <X size={22} color="#FFFFFF" />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingTop: 12,
  },
  leftWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginRight: 8,
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 1,
  },
  followBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: '#5F03FF',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.65)',
  },
  followingBtn: {
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderColor: 'rgba(255,255,255,0.8)',
  },
  followText: {
    fontFamily: infliqFonts.bold,
    fontSize: 11.5,
    color: '#FFFFFF',
  },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  username: {
    fontFamily: infliqFonts.bold,
    fontSize: 14,
    color: '#FFFFFF',
  },
  time: {
    fontFamily: infliqFonts.regular,
    fontSize: 12.5,
    color: 'rgba(255,255,255,0.75)',
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconBtn: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
