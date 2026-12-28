import React, { useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import {
  Archive,
  BarChart2,
  Bookmark,
  CopyPlus,
  EyeOff,
  Flag,
  HeartOff,
  Info,
  MessageSquareOff,
  QrCode,
  Repeat,
  Sparkles,
  Trash2,
  TrendingUp,
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { engagementV2Api, postsV2Api } from '../../services/infliqApi';
import { fx, infliqFonts } from '../../theme';

export interface PostOptionsTarget {
  id: string;
  authorId: string;
  authorName: string;
  caption?: string;
  thumbnailUri?: string;
  likesCount?: number;
  commentsCount?: number;
  sharesCount?: number;
}

interface Props {
  visible: boolean;
  variant: 'short' | 'post';
  item: PostOptionsTarget | null;
  isOwner: boolean;
  autoScroll?: boolean;
  onToggleAutoScroll?: (next: boolean) => void;
  onClose: () => void;
  onDeleted?: (id: string) => void;
  onArchived?: (id: string) => void;
}

export function PostOptionsSheet({
  visible,
  variant,
  item,
  isOwner,
  autoScroll = false,
  onToggleAutoScroll,
  onClose,
  onDeleted,
  onArchived,
}: Props) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [saved, setSaved] = useState(false);
  const [hideLikes, setHideLikes] = useState(false);
  const [hideShares, setHideShares] = useState(false);
  const [commentsOff, setCommentsOff] = useState(false);

  if (!item) return null;

  const handleSave = () => {
    const next = !saved;
    setSaved(next);
    const req = next ? engagementV2Api.savePost(item.id) : engagementV2Api.unsavePost(item.id);
    req
      .then(() => {
        Alert.alert(next ? 'Saved' : 'Unsaved', next ? 'Added to your saved items.' : 'Removed from saved items.');
      })
      .catch((e: any) => {
        setSaved(!next);
        Alert.alert('Error', e?.message || 'Unable to update save state.');
      });
  };

  const handleDelete = () => {
    Alert.alert(
      variant === 'short' ? 'Delete Short' : 'Delete Post',
      'Are you sure you want to delete this?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            postsV2Api
              .remove(item.id)
              .then(() => {
                onClose();
                onDeleted?.(item.id);
              })
              .catch((e: any) => Alert.alert('Delete Failed', e?.message || 'Unable to delete.'));
          },
        },
      ],
    );
  };

  const handleArchive = () => {
    postsV2Api
      .update(item.id, { archived: true })
      .then(() => {
        onClose();
        onArchived?.(item.id);
        Alert.alert('Archived', 'Moved to your archived posts.');
      })
      .catch((e: any) => Alert.alert('Archive Failed', e?.message || 'Unable to archive.'));
  };

  const handleReport = () => {
    engagementV2Api
      .report({ targetType: 'post', targetId: item.id, reason: 'Inappropriate content' })
      .then(() => {
        onClose();
        Alert.alert('Reported', 'Thank you. Your report has been submitted.');
      })
      .catch((e: any) => Alert.alert('Report Failed', e?.message || 'Unable to submit report.'));
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, fx(16)) + fx(10) }]}
          onPress={() => {}}
        >
          <View style={styles.handle} />

          {variant === 'short' ? (
            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: fx(540) }}>
              {/* Top audio/thumbnail header */}
              <View style={styles.shortHeader}>
                {item.thumbnailUri ? (
                  <Image source={{ uri: item.thumbnailUri }} style={styles.shortThumb} contentFit="cover" />
                ) : (
                  <View style={[styles.shortThumb, { backgroundColor: '#E5E7EB' }]} />
                )}
                <View style={{ flex: 1 }}>
                  <Text style={styles.shortTitle} numberOfLines={1}>
                    {item.caption || `${item.authorName} · Original Audio`}
                  </Text>
                  <Text style={styles.shortSub}>Audio · {item.authorName}</Text>
                </View>
              </View>

              <Row
                icon={<Repeat size={20} color="#101828" />}
                label="Remix and sequence"
                onPress={() => {
                  onClose();
                  router.push('/(tabs)/create?mode=short' as never);
                }}
              />
              <View style={styles.sep} />
              <Row
                icon={<Bookmark size={20} color="#101828" fill={saved ? '#101828' : 'none'} />}
                label={saved ? 'Saved' : 'Save'}
                onPress={handleSave}
              />
              <Row
                icon={<CopyPlus size={20} color="#101828" />}
                label="Remix This Short"
                onPress={() => {
                  onClose();
                  router.push('/(tabs)/create?mode=short' as never);
                }}
              />
              <View style={styles.sep} />
              <Row
                icon={<TrendingUp size={20} color="#5F03FF" />}
                label="Boost short"
                labelColor="#5F03FF"
                onPress={() => {
                  onClose();
                  router.push('/payments' as never);
                }}
              />
              <View style={styles.row}>
                <View style={styles.rowIcon}>
                  <Sparkles size={20} color="#101828" />
                </View>
                <Text style={[styles.rowLabel, { flex: 1 }]}>Auto scroll</Text>
                <Switch
                  value={autoScroll}
                  onValueChange={(v) => onToggleAutoScroll?.(v)}
                  trackColor={{ false: '#D0D5DD', true: '#5F03FF' }}
                />
              </View>
              <Row
                icon={<Info size={20} color="#101828" />}
                label="Why you're seeing this post"
                onPress={() => Alert.alert('About this Short', `Shared publicly by ${item.authorName} on INFLIQ.`)}
              />
              {!isOwner ? (
                <Row
                  icon={<Flag size={20} color="#D92D20" />}
                  label="Report"
                  labelColor="#D92D20"
                  onPress={handleReport}
                />
              ) : (
                <Row
                  icon={<Trash2 size={20} color="#D92D20" />}
                  label="Delete"
                  labelColor="#D92D20"
                  onPress={handleDelete}
                />
              )}
            </ScrollView>
          ) : (
            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: fx(540) }}>
              {/* Top 2 quick-action cards: Save + QR code */}
              <View style={styles.quickRow}>
                <TouchableOpacity activeOpacity={0.85} onPress={handleSave} style={styles.quickCard}>
                  <Bookmark size={22} color="#101828" fill={saved ? '#101828' : 'none'} />
                  <Text style={styles.quickLabel}>{saved ? 'Saved' : 'Save'}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() =>
                    Alert.alert('Post QR Code', `INFLIQ Post by ${item.authorName}\nhttps://infliq.app/post/${item.id}`)
                  }
                  style={styles.quickCard}
                >
                  <QrCode size={22} color="#101828" />
                  <Text style={styles.quickLabel}>QR code</Text>
                </TouchableOpacity>
              </View>

              {isOwner ? (
                <Row icon={<Archive size={20} color="#101828" />} label="Archive" onPress={handleArchive} />
              ) : null}
              <Row
                icon={<HeartOff size={20} color="#101828" />}
                label={hideLikes ? 'Unhide like count' : 'Hide like count'}
                onPress={() => setHideLikes((v) => !v)}
              />
              <Row
                icon={<EyeOff size={20} color="#101828" />}
                label={hideShares ? 'Unhide share count' : 'Hide share count'}
                onPress={() => setHideShares((v) => !v)}
              />
              <Row
                icon={<MessageSquareOff size={20} color="#101828" />}
                label={commentsOff ? 'Turn on commenting' : 'Turn off commenting'}
                onPress={() => setCommentsOff((v) => !v)}
              />
              <Row
                icon={<CopyPlus size={20} color="#101828" />}
                label="Create short from this post"
                onPress={() => {
                  onClose();
                  router.push('/(tabs)/create?mode=short' as never);
                }}
              />
              <Row
                icon={<BarChart2 size={20} color="#101828" />}
                label="View Insights"
                onPress={() =>
                  Alert.alert(
                    'Post Insights',
                    `Likes: ${item.likesCount ?? 0}\nComments: ${item.commentsCount ?? 0}\nShares: ${item.sharesCount ?? 0}`,
                  )
                }
              />
              {!isOwner ? (
                <Row
                  icon={<Flag size={20} color="#D92D20" />}
                  label="Report"
                  labelColor="#D92D20"
                  onPress={handleReport}
                />
              ) : (
                <Row
                  icon={<Trash2 size={20} color="#D92D20" />}
                  label="Delete"
                  labelColor="#D92D20"
                  onPress={handleDelete}
                />
              )}
            </ScrollView>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function Row({
  icon,
  label,
  labelColor = '#101828',
  onPress,
}: {
  icon: React.ReactNode;
  label: string;
  labelColor?: string;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity activeOpacity={0.7} onPress={onPress} style={styles.row}>
      <View style={styles.rowIcon}>{icon}</View>
      <Text style={[styles.rowLabel, { color: labelColor }]}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: fx(24),
    borderTopRightRadius: fx(24),
    paddingHorizontal: fx(18),
    paddingTop: fx(10),
  },
  handle: {
    alignSelf: 'center',
    width: fx(40),
    height: fx(4),
    borderRadius: fx(2),
    backgroundColor: '#D0D5DD',
    marginBottom: fx(12),
  },
  shortHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: fx(12),
    paddingBottom: fx(12),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E5E7EB',
    marginBottom: fx(4),
  },
  shortThumb: {
    width: fx(40),
    height: fx(40),
    borderRadius: fx(8),
  },
  shortTitle: {
    fontFamily: infliqFonts.semiBold,
    fontSize: fx(14),
    color: '#101828',
  },
  shortSub: {
    fontFamily: infliqFonts.regular,
    fontSize: fx(12),
    color: '#667085',
    marginTop: fx(2),
  },
  quickRow: {
    flexDirection: 'row',
    gap: fx(12),
    marginBottom: fx(10),
  },
  quickCard: {
    flex: 1,
    height: fx(72),
    borderRadius: fx(16),
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
    gap: fx(6),
  },
  quickLabel: {
    fontFamily: infliqFonts.medium,
    fontSize: fx(13),
    color: '#101828',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: fx(13),
    gap: fx(14),
  },
  rowIcon: {
    width: fx(26),
    alignItems: 'center',
  },
  rowLabel: {
    fontFamily: infliqFonts.medium,
    fontSize: fx(15),
  },
  sep: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: '#E5E7EB',
    marginVertical: fx(4),
  },
});
