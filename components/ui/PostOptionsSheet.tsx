import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import QRCode from 'react-native-qrcode-svg';
import { showInfliqToast } from './InfliqToast';
import { useAppStore } from '../../store';
import {
  Archive,
  Ban,
  BarChart2,
  Bookmark,
  BookmarkCheck,
  CopyPlus,
  Eye,
  EyeOff,
  Flag,
  Heart,
  HeartOff,
  MessageSquare,
  MessageSquareOff,
  QrCode,
  Share2,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ReportModal } from '../safety/ReportModal';
import { engagementV2Api, postsV2Api, socialV2Api } from '../../services/infliqApi';
import { fx, infliqFonts } from '../../theme';

export interface PostOptionsTarget {
  id: string;
  authorId: string;
  authorName: string;
  caption?: string;
  thumbnailUri?: string;
  mediaUri?: string;
  likesCount?: number;
  commentsCount?: number;
  sharesCount?: number;
  viewsCount?: number;
  durationSeconds?: number | null;
}

interface Props {
  visible: boolean;
  variant: 'short' | 'post' | 'vision';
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
  const saved = useAppStore((s) => !!(item?.id && s.savedPostIds[item.id]));
  const setPostSaved = useAppStore((s) => s.setPostSaved);
  const hideLikes = useAppStore((s) => !!(item?.id && s.hiddenLikePostIds[item.id]));
  const setPostHideLikes = useAppStore((s) => s.setPostHideLikes);
  const hideShares = useAppStore((s) => !!(item?.id && s.hiddenSharePostIds[item.id]));
  const setPostHideShares = useAppStore((s) => s.setPostHideShares);
  const commentsOff = useAppStore((s) => !!(item?.id && s.commentsDisabledPostIds[item.id]));
  const setPostCommentsDisabled = useAppStore((s) => s.setPostCommentsDisabled);

  const [qrOpen, setQrOpen] = useState(false);
  const [insightsOpen, setInsightsOpen] = useState(false);
  const [insightsLoading, setInsightsLoading] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [insightsData, setInsightsData] = useState<{
    views: number;
    likes: number;
    comments: number;
    shares: number;
    saves: number;
  } | null>(null);

  useEffect(() => {
    if (!visible) {
      setQrOpen(false);
      setInsightsOpen(false);
    }
  }, [visible]);

  if (!item) return null;

  const typeLabel = variant === 'short' ? 'short' : variant === 'vision' ? 'video' : 'post';
  const shareUrl = `https://infliq.app/${variant === 'vision' ? 'vision' : variant === 'short' ? 'shorts' : 'post'}/${item.id}`;

  const handleSave = () => {
    const next = !saved;
    setPostSaved(item.id, next);
    const req = next ? engagementV2Api.savePost(item.id) : engagementV2Api.unsavePost(item.id);
    req
      .then(() => {
        showInfliqToast({
          title: next ? 'Saved' : 'Removed from Saved',
          message: next
            ? `Added this ${variant === 'short' ? 'Short' : 'post'} to your saved collection.`
            : `Removed this ${variant === 'short' ? 'Short' : 'post'} from saved items.`,
          kind: 'saved',
        });
      })
      .catch((e: any) => {
        setPostSaved(item.id, !next);
        showInfliqToast({ title: 'Save Failed', message: e?.message || 'Unable to update save state.', kind: 'error' });
      });
  };

  const handleDelete = () => {
    Alert.alert(
      variant === 'short' ? 'Delete Short' : variant === 'vision' ? 'Delete Video' : 'Delete Post',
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
              .catch((e: any) => showInfliqToast({ title: 'Delete Failed', message: e?.message || 'Unable to delete.', kind: 'error' }));
          },
        },
      ],
    );
  };

  const handleToggleHideLikes = () => {
    const next = !hideLikes;
    setPostHideLikes(item.id, next);
    postsV2Api.update(item.id, { hideLikeCount: next }).catch(() => {});
    showInfliqToast({
      title: next ? 'Like Count Hidden' : 'Like Count Visible',
      message: next ? 'Public like count is now hidden.' : 'Public like count is visible again.',
      kind: 'info',
    });
  };

  const handleToggleHideShares = () => {
    const next = !hideShares;
    setPostHideShares(item.id, next);
    postsV2Api.update(item.id, { hideShareCount: next }).catch(() => {});
    showInfliqToast({
      title: next ? 'Share Count Hidden' : 'Share Count Visible',
      message: next ? 'Public share count is now hidden.' : 'Public share count is visible again.',
      kind: 'info',
    });
  };

  const handleToggleComments = () => {
    const next = !commentsOff;
    setPostCommentsDisabled(item.id, next);
    postsV2Api.update(item.id, { commentsDisabled: next }).catch(() => {});
    showInfliqToast({
      title: next ? 'Commenting Turned Off' : 'Commenting Turned On',
      message: next ? 'Comments are disabled for this content.' : 'Comments are now enabled.',
      kind: 'info',
    });
  };

  const openInsights = () => {
    setInsightsOpen(true);
    setInsightsLoading(true);
    Promise.all([
      engagementV2Api.batchMetrics([item.id]).catch(() => null),
      isOwner ? postsV2Api.getViewers(item.id).catch(() => null) : Promise.resolve(null),
      postsV2Api.getById(item.id).catch(() => null),
    ])
      .then(([mRes, vRes, pRes]: any[]) => {
        const m = mRes?.metrics?.[item.id] || {};
        const p = pRes?.post ?? pRes ?? {};
        const viewersArr: any[] = Array.isArray(vRes?.viewers) ? vRes.viewers : Array.isArray(vRes?.users) ? vRes.users : [];
        const uniqViews = viewersArr.length > 0 ? viewersArr.length : Number(vRes?.totalCount ?? vRes?.viewersCount ?? p?.views_count ?? item.viewsCount ?? 0);
        setInsightsData({
          views: uniqViews,
          likes: Number(m.likesCount ?? p?.likes_count ?? item.likesCount ?? 0),
          comments: Number(m.commentsCount ?? p?.comments_count ?? item.commentsCount ?? 0),
          shares: Number(m.sharesCount ?? p?.shares_count ?? item.sharesCount ?? 0),
          saves: Number(m.savesCount ?? p?.saves_count ?? 0),
        });
      })
      .finally(() => setInsightsLoading(false));
  };

  const handleArchive = () => {
    postsV2Api
      .update(item.id, { archived: true })
      .then(() => {
        onClose();
        onArchived?.(item.id);
        showInfliqToast({ title: 'Archived', message: 'Moved to your archived posts.', kind: 'info' });
      })
      .catch((e: any) => showInfliqToast({ title: 'Archive Failed', message: e?.message || 'Unable to archive.', kind: 'error' }));
  };

  const handleReport = () => {
    setReportOpen(true);
  };

  const handleBlockAuthor = () => {
    if (!item.authorId) return;
    Alert.alert(
      `Block @${item.authorName}?`,
      'They will no longer be able to message, call, or interact with you.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Block',
          style: 'destructive',
          onPress: () => {
            socialV2Api
              .blockUser(item.authorId)
              .then(() => {
                onClose();
                onDeleted?.(item.id);
                showInfliqToast({ title: 'User Blocked', message: `@${item.authorName} has been blocked.`, kind: 'info' });
              })
              .catch((e: any) =>
                showInfliqToast({ title: 'Block Failed', message: e?.message || 'Unable to block user.', kind: 'error' }),
              );
          },
        },
      ],
    );
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <ReportModal
        visible={reportOpen}
        targetType={variant === 'short' ? 'short' : 'post'}
        targetId={item.id}
        targetLabel={variant}
        onClose={() => setReportOpen(false)}
        onSubmitted={() => onClose()}
      />
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, fx(16)) + fx(10) }]}
          onPress={() => {}}
        >
          <View style={styles.handle} />

          <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: fx(560) }}>
            {variant === 'short' ? (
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
            ) : null}

            {/* Top 2 quick-action cards: Save + QR code */}
            <View style={styles.quickRow}>
              <TouchableOpacity activeOpacity={0.85} onPress={handleSave} style={styles.quickCard}>
                {saved ? (
                  <BookmarkCheck size={22} color="#5F03FF" strokeWidth={2.4} />
                ) : (
                  <Bookmark size={22} color="#667085" strokeWidth={1.6} />
                )}
                <Text style={[styles.quickLabel, saved && { color: '#5F03FF', fontWeight: '700' }]}>
                  {saved ? 'Saved' : `Save ${typeLabel}`}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity activeOpacity={0.85} onPress={() => setQrOpen(true)} style={styles.quickCard}>
                <QrCode size={22} color="#101828" />
                <Text style={styles.quickLabel}>QR code</Text>
              </TouchableOpacity>
            </View>

            {isOwner ? (
              <>
                <Row icon={<Archive size={20} color="#101828" />} label="Archive" onPress={handleArchive} />
                <Row
                  icon={hideLikes ? <Heart size={20} color="#5F03FF" /> : <HeartOff size={20} color="#101828" />}
                  label={hideLikes ? 'Unhide like count' : 'Hide like count'}
                  labelColor={hideLikes ? '#5F03FF' : '#101828'}
                  onPress={handleToggleHideLikes}
                />
                <Row
                  icon={hideShares ? <Eye size={20} color="#5F03FF" /> : <EyeOff size={20} color="#101828" />}
                  label={hideShares ? 'Unhide share count' : 'Hide share count'}
                  labelColor={hideShares ? '#5F03FF' : '#101828'}
                  onPress={handleToggleHideShares}
                />
                <Row
                  icon={commentsOff ? <MessageSquare size={20} color="#5F03FF" /> : <MessageSquareOff size={20} color="#101828" />}
                  label={commentsOff ? 'Turn on commenting' : 'Turn off commenting'}
                  labelColor={commentsOff ? '#5F03FF' : '#101828'}
                  onPress={handleToggleComments}
                />
              </>
            ) : null}

            {variant !== 'short' || isOwner ? (
              <Row
                icon={<CopyPlus size={20} color="#101828" />}
                label={variant === 'short' ? 'Remix This Short' : `Create short from this ${typeLabel}`}
                onPress={() => {
                  onClose();
                  router.push({
                    pathname: '/(tabs)/create',
                    params: {
                      mode: 'short',
                      ...(item.mediaUri || item.thumbnailUri ? { mediaUri: item.mediaUri || item.thumbnailUri } : {}),
                      ...(item.caption ? { caption: item.caption } : {}),
                      sourcePostId: item.id,
                    },
                  } as never);
                }}
              />
            ) : null}

            {isOwner ? (
              <Row icon={<BarChart2 size={20} color="#101828" />} label="View Insights" onPress={openInsights} />
            ) : null}

            {variant === 'short' ? (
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
            ) : null}

            {!isOwner ? (
              <>
                <Row
                  icon={<Flag size={20} color="#D92D20" />}
                  label="Report"
                  labelColor="#D92D20"
                  onPress={handleReport}
                />
                {item.authorId ? (
                  <Row
                    icon={<Ban size={20} color="#D92D20" />}
                    label={`Block @${item.authorName}`}
                    labelColor="#D92D20"
                    onPress={handleBlockAuthor}
                  />
                ) : null}
              </>
            ) : (
              <Row
                icon={<Trash2 size={20} color="#D92D20" />}
                label="Delete"
                labelColor="#D92D20"
                onPress={handleDelete}
              />
            )}
          </ScrollView>
        </Pressable>
      </Pressable>

      {/* Scannable QR Code Modal */}
      <Modal visible={qrOpen} transparent animationType="fade" onRequestClose={() => setQrOpen(false)}>
        <Pressable style={styles.modalCenterBackdrop} onPress={() => setQrOpen(false)}>
          <Pressable style={styles.modalCard} onPress={() => {}}>
            <View style={styles.modalCardHeader}>
              <Text style={styles.modalCardTitle}>QR Code</Text>
              <TouchableOpacity onPress={() => setQrOpen(false)} hitSlop={8}>
                <X size={20} color="#667085" />
              </TouchableOpacity>
            </View>
            <View style={styles.qrBox}>
              <QRCode value={shareUrl} size={fx(180)} color="#101828" backgroundColor="#FFFFFF" />
            </View>
            <Text style={styles.qrSub} numberOfLines={1}>
              @{item.authorName} · {typeLabel.toUpperCase()}
            </Text>
            <TouchableOpacity
              activeOpacity={0.85}
              style={styles.primaryBtn}
              onPress={() => {
                Share.share({ message: `Check out this ${typeLabel} on INFLIQ: ${shareUrl}` }).catch(() => {});
              }}
            >
              <Share2 size={16} color="#FFFFFF" />
              <Text style={styles.primaryBtnText}>Share Link</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Instagram-Style Insights Modal */}
      <Modal visible={insightsOpen} transparent animationType="slide" onRequestClose={() => setInsightsOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setInsightsOpen(false)}>
          <Pressable style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, fx(20)) }]} onPress={() => {}}>
            <View style={styles.handle} />
            <View style={styles.modalCardHeader}>
              <Text style={styles.modalCardTitle}>Insights</Text>
              <TouchableOpacity onPress={() => setInsightsOpen(false)} hitSlop={8}>
                <X size={20} color="#667085" />
              </TouchableOpacity>
            </View>
            {insightsLoading ? (
              <View style={{ paddingVertical: fx(32), alignItems: 'center' }}>
                <ActivityIndicator size="small" color="#5F03FF" />
              </View>
            ) : (
              <View style={{ gap: fx(10), paddingBottom: fx(10) }}>
                <View style={styles.insightGrid}>
                  <InsightStat label="Views" value={String(insightsData?.views ?? 0)} />
                  <InsightStat label="Likes" value={String(insightsData?.likes ?? 0)} />
                  <InsightStat label="Comments" value={String(insightsData?.comments ?? 0)} />
                  <InsightStat label="Shares" value={String(insightsData?.shares ?? 0)} />
                  <InsightStat label="Saves" value={String(insightsData?.saves ?? 0)} />
                  <InsightStat
                    label="Engagement"
                    value={
                      (insightsData?.views ?? 0) > 0
                        ? `${Math.min(
                            100,
                            Math.round(
                              (((insightsData?.likes ?? 0) +
                                (insightsData?.comments ?? 0) +
                                (insightsData?.shares ?? 0) +
                                (insightsData?.saves ?? 0)) /
                                Math.max(1, insightsData?.views ?? 1)) *
                                100,
                            ),
                          )}%`
                        : '0%'
                    }
                  />
                </View>
              </View>
            )}
          </Pressable>
        </Pressable>
      </Modal>
    </Modal>
  );
}

function InsightStat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.insightCard}>
      <Text style={styles.insightVal}>{value}</Text>
      <Text style={styles.insightLabel}>{label}</Text>
    </View>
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
  modalCenterBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: fx(24),
  },
  modalCard: {
    width: '100%',
    maxWidth: fx(340),
    backgroundColor: '#FFFFFF',
    borderRadius: fx(22),
    padding: fx(20),
    alignItems: 'center',
    gap: fx(14),
  },
  modalCardHeader: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalCardTitle: {
    fontFamily: infliqFonts.bold,
    fontSize: fx(17),
    color: '#101828',
  },
  qrBox: {
    padding: fx(14),
    borderRadius: fx(16),
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EAECF0',
  },
  qrSub: {
    fontFamily: infliqFonts.medium,
    fontSize: fx(13),
    color: '#667085',
  },
  primaryBtn: {
    width: '100%',
    height: fx(44),
    borderRadius: fx(12),
    backgroundColor: '#5F03FF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: fx(8),
  },
  primaryBtnText: {
    fontFamily: infliqFonts.semiBold,
    fontSize: fx(14),
    color: '#FFFFFF',
  },
  insightGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: fx(10),
  },
  insightCard: {
    width: '31%',
    backgroundColor: '#F9FAFB',
    borderRadius: fx(14),
    paddingVertical: fx(14),
    paddingHorizontal: fx(10),
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#EAECF0',
  },
  insightVal: {
    fontFamily: infliqFonts.bold,
    fontSize: fx(18),
    color: '#101828',
  },
  insightLabel: {
    fontFamily: infliqFonts.medium,
    fontSize: fx(12),
    color: '#667085',
    marginTop: fx(2),
  },
});
