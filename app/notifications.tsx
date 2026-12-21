import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useTheme } from '../theme';
import { engagementApi, socialApi } from '../services/api';

export default function NotificationsScreen() {
  const { theme } = useTheme();
  const router = useRouter();
  const [requests, setRequests] = useState<Array<Record<string, unknown>>>([]);
  const [activity, setActivity] = useState<Record<string, unknown[]>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const [reqRes, actRes] = await Promise.all([
      socialApi.getIncomingRequests().catch(() => ({ requests: [] as Array<Record<string, unknown>> })),
      engagementApi.myActivity().catch(() => ({ activity: {} as Record<string, unknown[]> })),
    ]);
    setRequests(reqRes.requests || []);
    setActivity(actRes.activity || {});
  }, []);

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, [load]);

  const handleRequestAction = async (id: string, accept: boolean) => {
    try {
      if (accept) await socialApi.acceptRequest(id);
      else await socialApi.rejectRequest(id);
      setRequests((prev) => prev.filter((r) => String(r.id) !== id));
    } catch {
      // ignore
    }
  };

  const recentLikes = Array.isArray(activity.likes) ? activity.likes : [];
  const recentComments = Array.isArray(activity.comments) ? activity.comments : [];

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.colors.surfaceDefault }]}>
      <View style={[styles.header, { borderBottomColor: theme.colors.borderSubtle }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color={theme.colors.textPrimary} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: theme.colors.textPrimary }]}>Notifications</Text>
        <View style={{ width: 36 }} />
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={{ padding: 16, gap: 14 }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={async () => {
                setRefreshing(true);
                await load();
                setRefreshing(false);
              }}
              tintColor={theme.colors.primary}
            />
          }
        >
          <Text style={[styles.sectionTitle, { color: theme.colors.textSecondary }]}>
            FOLLOW REQUESTS ({requests.length})
          </Text>
          {requests.length === 0 ? (
            <View style={[styles.card, { backgroundColor: theme.colors.surfaceCard, borderColor: theme.colors.borderSubtle }]}>
              <Text style={{ color: theme.colors.textSecondary, fontSize: 13 }}>No pending follow requests.</Text>
            </View>
          ) : (
            requests.map((r, idx) => (
              <View
                key={String(r.id ?? idx)}
                style={[styles.card, { backgroundColor: theme.colors.surfaceCard, borderColor: theme.colors.borderSubtle }]}
              >
                <Text style={[styles.itemTitle, { color: theme.colors.textPrimary }]}>
                  @{String(r.requesterUsername ?? r.requester_id ?? 'user')} requested to follow you
                </Text>
                <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
                  <TouchableOpacity
                    onPress={() => handleRequestAction(String(r.id), true)}
                    style={[styles.btn, { backgroundColor: theme.colors.primary }]}
                  >
                    <Text style={{ color: '#FFF', fontWeight: '700', fontSize: 13 }}>Accept</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => handleRequestAction(String(r.id), false)}
                    style={[styles.btn, { backgroundColor: theme.colors.surfaceSubtle, borderWidth: 1, borderColor: theme.colors.borderDefault }]}
                  >
                    <Text style={{ color: theme.colors.textPrimary, fontWeight: '600', fontSize: 13 }}>Decline</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))
          )}

          <Text style={[styles.sectionTitle, { color: theme.colors.textSecondary, marginTop: 8 }]}>
            RECENT ACTIVITY
          </Text>
          {recentLikes.length === 0 && recentComments.length === 0 ? (
            <View style={[styles.card, { backgroundColor: theme.colors.surfaceCard, borderColor: theme.colors.borderSubtle }]}>
              <Text style={{ color: theme.colors.textSecondary, fontSize: 13 }}>
                Your recent likes, comments, and interactions will appear here.
              </Text>
            </View>
          ) : (
            <>
              {recentLikes.slice(0, 10).map((item, idx) => (
                <View
                  key={`like-${idx}`}
                  style={[styles.card, { backgroundColor: theme.colors.surfaceCard, borderColor: theme.colors.borderSubtle }]}
                >
                  <Text style={{ color: theme.colors.textPrimary, fontSize: 14 }}>
                    ❤️ Liked post {String((item as Record<string, unknown>).post_id ?? '')}
                  </Text>
                </View>
              ))}
              {recentComments.slice(0, 10).map((item, idx) => (
                <View
                  key={`comment-${idx}`}
                  style={[styles.card, { backgroundColor: theme.colors.surfaceCard, borderColor: theme.colors.borderSubtle }]}
                >
                  <Text style={{ color: theme.colors.textPrimary, fontSize: 14 }}>
                    💬 Commented: {String((item as Record<string, unknown>).body ?? '')}
                  </Text>
                </View>
              ))}
            </>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  backBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 17, fontWeight: '700' },
  sectionTitle: { fontSize: 11, fontWeight: '700', letterSpacing: 0.8 },
  card: { padding: 14, borderRadius: 14, borderWidth: 1 },
  itemTitle: { fontSize: 14, fontWeight: '600' },
  btn: { flex: 1, height: 38, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
});
