import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import {
  getPlanByTier,
  MEMBERSHIP_PLANS,
  MembershipBadge,
  type MembershipPlanConfig,
  type MembershipTier,
  resolveMembershipTier,
} from '../../components/ui/MembershipBadge';
import { LoadError } from '../../components/ui/LoadError';
import { trackFailures } from '../../services/http';
import { showInfliqToast } from '../../components/ui/InfliqToast';
import { C, Group, InfoCard, Intro, PrimaryButton, Row, SectionDivider, SettingsPage, settingsIcons, useToggles } from '../../components/ui/SettingsKit';
import { useAuth } from '../../hooks/useAuth';
import { paymentsV2Api, usersV2Api } from '../../services/infliqApi';
import { fx, infliqFonts, useTheme } from '../../theme';

// Figma: Verified 4:24495
const I = {
  avatar64: require('../../assets/figma/settings/avatar-64.png'),
  badge: require('../../assets/figma/settings/verified-badge.svg'),
  badgeCheck: require('../../assets/figma/settings/badge-check.svg'),
  contact: require('../../assets/figma/settings/contact.svg'),
};

export default function Verified() {
  const { user, updateUser } = useAuth();
  const { theme } = useTheme();
  const isDark = theme.isDark;
  const t = useToggles({ badge: true });
  const [status, setStatus] = useState<'verified' | 'pending' | 'eligible' | null>(null);
  const [activeTier, setActiveTier] = useState<MembershipTier | null>(() => resolveMembershipTier(user as any, null));
  const [selectedTier, setSelectedTier] = useState<MembershipTier>('blue');
  const [pendingOrder, setPendingOrder] = useState<{ id: string; txnid?: string; tier: MembershipTier } | null>(null);
  const [paying, setPaying] = useState(false);
  const [verifyingPayment, setVerifyingPayment] = useState(false);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [loadError, setLoadError] = useState<unknown>(null);

  const displayName = (user as any)?.displayName || user?.name || user?.username || 'User';
  const activePlan = getPlanByTier(activeTier);

  const syncMembershipState = useCallback(async () => {
    setLoadingOrders(true);
    setLoadError(null);
    try {
      const { soft, throwIfEmpty } = trackFailures();
      const [verRes, ordersRes]: [any, any] = await Promise.all([
        soft(usersV2Api.getVerificationRequest()),
        soft(paymentsV2Api.listOrders()),
      ]);

      if (verRes?.status === 'pending' || verRes?.status === 'eligible' || verRes?.status === 'verified') {
        setStatus(verRes.status);
      }

      // Without the order history the current badge is unknown, so leave it as it is.
      throwIfEmpty(!ordersRes);

      const ordersList: Array<Record<string, any>> = Array.isArray(ordersRes)
        ? ordersRes
        : Array.isArray(ordersRes?.orders)
          ? ordersRes.orders
          : Array.isArray(ordersRes?.data)
            ? ordersRes.data
            : [];

      const resolved = resolveMembershipTier(user as any, ordersList);
      setActiveTier(resolved);
      if (resolved) {
        setSelectedTier(resolved);
        if ((user as any)?.membershipTier !== resolved) {
          updateUser({ membershipTier: resolved } as any);
        }
      }
      throwIfEmpty(!verRes);
    } catch (error: unknown) {
      setLoadError(error);
    } finally {
      setLoadingOrders(false);
    }
  }, [user, updateUser]);

  useEffect(() => {
    syncMembershipState();
  }, [syncMembershipState]);

  const handleApply = async () => {
    try {
      await usersV2Api.submitVerificationRequest({ category: 'creator', reason: 'Official INFLIQ creator account' });
      setStatus('pending');
      showInfliqToast({ title: 'Submitted', message: 'Your verification request has been submitted for review.', kind: 'info' });
    } catch (err: any) {
      Alert.alert('Verification', err?.message || 'Unable to submit verification request.');
    }
  };

  const handleStartPayment = async (plan: MembershipPlanConfig) => {
    if (paying) return;
    if (activeTier === plan.tier) {
      showInfliqToast({ title: 'Already Active', message: `Your ${plan.name} membership is already active.`, kind: 'info' });
      return;
    }

    setPaying(true);
    try {
      const res: any = await paymentsV2Api.createOrder({
        amountMinor: plan.amountMinor,
        purpose: 'badge',
        firstname: displayName,
        email: (user as any)?.email || `${user?.username || 'member'}@infliq.app`,
        phone: (user as any)?.phone || '9999999999',
      });

      const orderId = res?.order?.id || res?.orderId || res?.id;
      const checkout = res?.checkout || res?.order?.checkout || {};
      const paymentUrl = checkout?.paymentUrl || res?.paymentUrl;

      if (!orderId) {
        throw new Error('Order creation did not return a valid order ID.');
      }

      setPendingOrder({ id: String(orderId), txnid: checkout?.txnid, tier: plan.tier });

      if (paymentUrl) {
        const supported = await Linking.canOpenURL(paymentUrl).catch(() => false);
        if (supported) {
          await Linking.openURL(paymentUrl);
        } else {
          Alert.alert('Complete Payment', `Open checkout URL to complete your ${plan.name} payment, then tap Verify Payment below.`);
        }
      } else {
        Alert.alert(
          'Checkout Initiated',
          `Order ${orderId} created for ${plan.name}. Complete payment and tap Verify Payment to confirm with the server.`,
        );
      }
    } catch (err: any) {
      showInfliqToast({
        title: 'Payment Failed',
        message: err?.message || 'Unable to initiate membership payment. No badge was assigned.',
        kind: 'error',
      });
    } finally {
      setPaying(false);
    }
  };

  const handleVerifyPendingOrder = async () => {
    if (!pendingOrder || verifyingPayment) return;
    setVerifyingPayment(true);
    try {
      const verifyRes: any = await paymentsV2Api.verifyOrder(pendingOrder.id, {
        txnid: pendingOrder.txnid,
        tier: pendingOrder.tier,
      });

      const orderObj = verifyRes?.order || verifyRes || {};
      const orderStatus = String(orderObj?.status || '').toLowerCase();
      const verified =
        verifyRes?.success === true &&
        ['captured', 'paid', 'verified', 'success', 'completed'].includes(orderStatus);

      if (verified) {
        setPendingOrder(null);
        setActiveTier(pendingOrder.tier);
        updateUser({ membershipTier: pendingOrder.tier } as any);
        showInfliqToast({
          title: 'Membership Activated',
          message: `${getPlanByTier(pendingOrder.tier)?.name || 'Badge'} verified and assigned to your profile.`,
          kind: 'published',
        });
        await syncMembershipState();
      } else if (orderStatus === 'pending' || orderStatus === 'initiated') {
        showInfliqToast({
          title: 'Payment Pending',
          message: 'Payment is still pending confirmation. Complete checkout and try verifying again.',
          kind: 'info',
        });
      } else {
        setPendingOrder(null);
        showInfliqToast({
          title: 'Payment Not Verified',
          message: `Order status: ${orderStatus || 'failed'}. Badge was not assigned.`,
          kind: 'error',
        });
      }
    } catch (err: any) {
      showInfliqToast({
        title: 'Verification Failed',
        message: err?.message || 'Could not verify payment with the server.',
        kind: 'error',
      });
    } finally {
      setVerifyingPayment(false);
    }
  };

  const selectedPlan = getPlanByTier(selectedTier) || MEMBERSHIP_PLANS[0];

  return (
    <SettingsPage title="Verified" section="INFLIQ Verified" note="Membership badges are assigned only after server-side payment verification.">
      {/* Compact Horizontal Identity Card */}
      <View
        style={[
          styles.heroCard,
          {
            backgroundColor: isDark ? '#131926' : '#FFFFFF',
            borderColor: isDark ? '#3B2D66' : '#E9D7FE',
          },
        ]}
      >
        <View style={[styles.avatarRing, { borderColor: activePlan?.color || '#5F03FF' }]}>
          <Image
            source={((user as any)?.avatarUrl || user?.avatar) ? { uri: (user as any)?.avatarUrl || user?.avatar } : I.avatar64}
            style={{ width: fx(52), height: fx(52), borderRadius: fx(26) }}
          />
        </View>
        <View style={{ flex: 1, gap: fx(3) }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: fx(6) }}>
            <Text style={{ fontFamily: infliqFonts.bold, fontSize: fx(16), color: isDark ? '#F9FAFB' : '#101828' }} numberOfLines={1}>
              {displayName}
            </Text>
            {activeTier ? (
              <MembershipBadge tier={activeTier} size={fx(17)} />
            ) : status === 'verified' ? (
              <Image source={I.badge} style={{ width: fx(16), height: fx(16) }} />
            ) : null}
          </View>
          <Text style={{ fontFamily: infliqFonts.regular, fontSize: fx(12.5), color: isDark ? '#98A2B3' : '#667085' }} numberOfLines={1}>
            {user?.username ? `@${user.username}` : 'INFLIQ Creator'}
            {activePlan ? ` · ${activePlan.name}` : status === 'verified' ? ' · Verified Member' : ''}
          </Text>
        </View>
        {activePlan || status === 'verified' ? (
        <View
          style={[
            styles.statusBadge,
            { backgroundColor: isDark ? '#251D3D' : '#F4EBFF', borderColor: isDark ? '#3B2D66' : '#E9D7FE' },
          ]}
        >
          <Text style={{ fontFamily: infliqFonts.bold, fontSize: fx(11), color: activePlan?.color || '#5F03FF' }}>
            {activePlan ? 'ACTIVE' : 'VERIFIED'}
          </Text>
        </View>
        ) : null}
      </View>

      {loadError ? <LoadError compact error={loadError} onRetry={syncMembershipState} /> : null}

      <Intro heading="Authentically you" text="Choose a Blue, Purple, or Gold membership badge. Badges activate automatically after backend payment verification." />

      {/* Three Payment-Based Membership Badges */}
      <View style={styles.sectionHeaderRow}>
        <Text style={[styles.sectionTitle, { color: isDark ? '#F9FAFB' : '#101828' }]}>Membership Badges</Text>
        {loadingOrders ? <ActivityIndicator size="small" color="#5F03FF" /> : null}
      </View>

      <View style={styles.plansList}>
        {MEMBERSHIP_PLANS.map((plan) => {
          const isSelected = selectedTier === plan.tier;
          const isActive = activeTier === plan.tier;
          const isPopular = plan.tier === 'purple';
          return (
            <Pressable
              key={plan.tier}
              onPress={() => setSelectedTier(plan.tier)}
              style={[
                styles.planCard,
                {
                  borderColor: isSelected ? plan.color : isDark ? '#1F2937' : '#EAECF0',
                  backgroundColor: isSelected ? (isDark ? '#1A162D' : plan.bgSoft) : isDark ? '#131926' : '#FFFFFF',
                },
              ]}
            >
              <View style={styles.planTopRow}>
                <View style={styles.planTitleRow}>
                  <View style={[styles.badgeIconWrap, { backgroundColor: isDark ? '#1F2937' : plan.bgSoft }]}>
                    <MembershipBadge tier={plan.tier} size={fx(22)} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={styles.planNameLine}>
                      <Text style={[styles.planName, { color: isDark ? '#F9FAFB' : '#101828' }]}>{plan.name}</Text>
                      {isActive ? (
                        <View style={[styles.activePill, { backgroundColor: plan.color }]}>
                          <Text style={styles.activePillText}>ACTIVE</Text>
                        </View>
                      ) : isPopular ? (
                        <View style={[styles.activePill, { backgroundColor: '#5F03FF' }]}>
                          <Text style={styles.activePillText}>POPULAR</Text>
                        </View>
                      ) : null}
                    </View>
                    <Text style={[styles.planSubtitle, { color: isDark ? '#98A2B3' : '#667085' }]}>{plan.subtitle}</Text>
                  </View>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={[styles.planPrice, { color: plan.color }]}>{plan.priceDisplay}</Text>
                  <Text style={[styles.planPeriod, { color: isDark ? '#98A2B3' : '#667085' }]}>{plan.billingPeriod}</Text>
                </View>
              </View>

              <View style={[styles.benefitsList, { borderTopColor: isDark ? '#1F2937' : '#F2F4F7' }]}>
                {plan.benefits.map((b) => (
                  <View key={b} style={styles.benefitRow}>
                    <Ionicons name="checkmark-circle" size={fx(15)} color={plan.color} />
                    <Text style={[styles.benefitText, { color: isDark ? '#D0D5DD' : '#344054' }]}>{b}</Text>
                  </View>
                ))}
              </View>
            </Pressable>
          );
        })}
      </View>

      {pendingOrder ? (
        <View style={styles.pendingBox}>
          <Text style={styles.pendingTitle}>Pending Payment Verification</Text>
          <Text style={styles.pendingDesc}>
            Order #{pendingOrder.id} ({getPlanByTier(pendingOrder.tier)?.name}) is awaiting server confirmation.
          </Text>
          <PrimaryButton
            label={verifyingPayment ? 'Verifying Payment...' : 'Verify Payment'}
            onPress={handleVerifyPendingOrder}
          />
        </View>
      ) : (
        <PrimaryButton
          label={
            paying
              ? 'Starting Checkout...'
              : activeTier === selectedPlan.tier
                ? `${selectedPlan.name} Active`
                : activeTier
                  ? `Switch to ${selectedPlan.name} (${selectedPlan.priceDisplay})`
                  : `Get ${selectedPlan.name} (${selectedPlan.priceDisplay})`
          }
          onPress={() => handleStartPayment(selectedPlan)}
        />
      )}

      <SectionDivider />

      <InfoCard
        icon={I.badgeCheck}
        title={activePlan ? `${activePlan.name} verified` : 'Your account is verified'}
        text={
          activePlan
            ? `Your ${activePlan.name} membership is verified and visible on your profile and posts.`
            : 'Identity confirmed. Upgrade to Blue, Purple, or Gold to display a colored membership badge.'
        }
      />
      <Group heading="Your verification">
        <Row icon={I.contact} label="Identity verification" detail="Government-issued ID confirmed" value="Complete" chevron />
        <Row icon={settingsIcons.shieldCheck} label="Account protection" detail="Two-factor authentication is enabled" value="Active" chevron />
      </Group>
      <SectionDivider />
      <Group heading="Manage verification">
        <Row label="Verification details" detail="Review your account information" chevron />
        <Row label="Badge visibility" detail="Shown on your profile and posts" toggle={t('badge')} />
        <Row label="Verification guidelines" chevron />
        <Row label="Get verification support" chevron />
      </Group>
      {status !== null && status !== 'verified' && (
        <PrimaryButton
          label={status === 'pending' ? 'Verification Pending' : 'Apply for Verification'}
          onPress={handleApply}
        />
      )}
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  heroCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: fx(12),
    paddingVertical: fx(14),
    paddingHorizontal: fx(14),
    borderRadius: fx(18),
    borderWidth: 1,
  },
  avatarRing: {
    padding: fx(3),
    borderRadius: fx(40),
    borderWidth: 2,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: fx(6),
    paddingHorizontal: fx(12),
    paddingVertical: fx(5),
    borderRadius: fx(999),
    borderWidth: 1,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: fx(4),
  },
  sectionTitle: {
    fontFamily: infliqFonts.bold,
    fontSize: fx(16),
    color: C.primary,
  },
  plansList: {
    gap: fx(12),
  },
  planCard: {
    borderWidth: 1.5,
    borderRadius: fx(18),
    padding: fx(16),
    gap: fx(12),
  },
  badgeIconWrap: {
    width: fx(40),
    height: fx(40),
    borderRadius: fx(12),
    alignItems: 'center',
    justifyContent: 'center',
  },
  planTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: fx(10),
  },
  planTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: fx(10),
    flex: 1,
  },
  planNameLine: {
    flexDirection: 'row', flexWrap: 'wrap',
    alignItems: 'center',
    gap: fx(8),
  },
  planName: {
    fontFamily: infliqFonts.bold,
    fontSize: fx(15.5),
  },
  planSubtitle: {
    fontFamily: infliqFonts.regular,
    fontSize: fx(12),
    color: '#64748B',
    marginTop: fx(2),
  },
  planPrice: {
    fontFamily: infliqFonts.bold,
    fontSize: fx(15.5),
  },
  planPeriod: {
    fontFamily: infliqFonts.regular,
    fontSize: fx(11),
    color: '#64748B',
  },
  activePill: {
    paddingHorizontal: fx(8),
    paddingVertical: fx(2),
    borderRadius: fx(999),
  },
  activePillText: {
    fontFamily: infliqFonts.bold,
    fontSize: fx(10),
    color: '#FFFFFF',
    letterSpacing: 0.4,
  },
  benefitsList: {
    gap: fx(8),
    paddingTop: fx(10),
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  benefitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: fx(8),
  },
  benefitText: {
    fontFamily: infliqFonts.regular,
    fontSize: fx(12.5),
    color: '#334155',
    flex: 1,
  },
  pendingBox: {
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FCD34D',
    borderRadius: fx(14),
    padding: fx(12),
    gap: fx(8),
    marginBottom: fx(8),
  },
  pendingTitle: {
    fontFamily: infliqFonts.bold,
    fontSize: fx(13),
    color: '#92400E',
  },
  pendingDesc: {
    fontFamily: infliqFonts.regular,
    fontSize: fx(12),
    color: '#78350F',
  },
});
