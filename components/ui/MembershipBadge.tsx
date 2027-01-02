import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { tr } from '../../i18n/app';

export type MembershipTier = 'blue' | 'purple' | 'gold';

export interface MembershipPlanConfig {
  tier: MembershipTier;
  name: string;
  label: string;
  subtitle: string;
  color: string;
  bgSoft: string;
  borderColor: string;
  icon: 'checkmark-circle' | 'diamond' | 'ribbon';
  billingPeriod: string;
  amountMinor: number;
  priceDisplay: string;
  benefits: string[];
}

export const MEMBERSHIP_PLANS: MembershipPlanConfig[] = [
  {
    tier: 'blue',
    name: tr('Blue Badge'),
    label: 'Blue',
    subtitle: 'Entry-level verified membership',
    color: '#1D9BF0',
    bgSoft: '#EFF6FF',
    borderColor: '#93C5FD',
    icon: 'checkmark-circle',
    billingPeriod: tr('Monthly'),
    amountMinor: 9900,
    priceDisplay: `₹99 ${tr('/ mo')}`,
    benefits: [
      'Official Blue verified badge on profile & posts',
      'Priority comment visibility',
      'Basic creator analytics',
    ],
  },
  {
    tier: 'purple',
    name: tr('Purple Badge'),
    label: 'Purple',
    subtitle: 'Mid-level creator membership',
    color: '#7D3CF8',
    bgSoft: '#F5F3FF',
    borderColor: '#C4B5FD',
    icon: 'diamond',
    billingPeriod: tr('Monthly'),
    amountMinor: 29900,
    priceDisplay: `₹299 ${tr('/ mo')}`,
    benefits: [
      'Distinctive Purple creator badge across INFLIQ',
      'Enhanced discovery boost in Explore & Shorts',
      'Dedicated creator support & analytics',
    ],
  },
  {
    tier: 'gold',
    name: tr('Gold Badge'),
    label: 'Gold',
    subtitle: 'Premium VIP membership',
    color: '#D97706',
    bgSoft: '#FFFBEB',
    borderColor: '#FCD34D',
    icon: 'ribbon',
    billingPeriod: tr('Monthly'),
    amountMinor: 59900,
    priceDisplay: `₹599 ${tr('/ mo')}`,
    benefits: [
      'Luxurious Gold badge on profile, posts & Live',
      'Maximum reach boost & priority verification',
      'Full suite of creator monetization & VIP tools',
    ],
  },
];

export function getPlanByTier(tier?: string | null): MembershipPlanConfig | null {
  if (!tier) return null;
  const normalized = tier.toLowerCase();
  return MEMBERSHIP_PLANS.find((p) => p.tier === normalized) || null;
}

/**
 * Determine active membership tier strictly from verified backend user data
 * and captured/non-refunded payment orders. Never trust unverified client selection.
 */
export function resolveMembershipTier(
  user?: Record<string, any> | null,
  orders?: Array<Record<string, any>> | null,
): MembershipTier | null {
  const directTier =
    user?.membershipTier ||
    user?.badgeTier ||
    user?.subscriptionTier ||
    user?.verifiedTier ||
    user?.membership_tier ||
    user?.badge_tier;
  if (typeof directTier === 'string') {
    const found = getPlanByTier(directTier);
    if (found) return found.tier;
  }

  if (Array.isArray(orders) && orders.length > 0) {
    const validStatuses = new Set(['captured', 'paid', 'verified', 'success', 'completed']);
    const activeOrders = orders.filter((o) => {
      const purpose = String(o?.purpose || '').toLowerCase();
      const status = String(o?.status || '').toLowerCase();
      if (purpose !== 'badge' && purpose !== 'subscription') return false;
      if (!validStatuses.has(status)) return false;
      if (o?.refundedAt || o?.isRefunded) return false;
      if (o?.expiresAt && new Date(o.expiresAt).getTime() < Date.now()) return false;
      return true;
    });

    if (activeOrders.length > 0) {
      // Pick the most recent valid verified order
      const sorted = [...activeOrders].sort((a, b) => {
        const ta = new Date(a?.updatedAt || a?.createdAt || 0).getTime();
        const tb = new Date(b?.updatedAt || b?.createdAt || 0).getTime();
        return tb - ta;
      });
      const latest = sorted[0];
      const metaTier = latest?.tier || latest?.badgeTier || latest?.metadata?.tier;
      if (typeof metaTier === 'string') {
        const found = getPlanByTier(metaTier);
        if (found) return found.tier;
      }
      const amt = Number(latest?.amountMinor ?? latest?.amount ?? 0);
      if (amt >= 59900) return 'gold';
      if (amt >= 29900) return 'purple';
      if (amt > 0) return 'blue';
    }
  }

  return null;
}

export function MembershipBadge({
  tier,
  size = 16,
}: {
  tier?: MembershipTier | null;
  size?: number;
}) {
  const scale = useRef(new Animated.Value(0.85)).current;
  const plan = getPlanByTier(tier);

  useEffect(() => {
    if (!plan) return;
    scale.setValue(0.85);
    Animated.spring(scale, {
      toValue: 1,
      friction: 6,
      tension: 120,
      useNativeDriver: true,
    }).start();
  }, [plan, scale]);

  if (!plan) return null;

  return (
    <Animated.View style={[styles.wrap, { transform: [{ scale }] }]}>
      <View
        style={[
          styles.badgeCircle,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: plan.color,
          },
        ]}
      >
        <Ionicons
          name={plan.tier === 'gold' ? 'star' : plan.tier === 'purple' ? 'diamond' : 'checkmark'}
          size={Math.round(size * 0.62)}
          color="#FFFFFF"
        />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeCircle: {
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.16,
    shadowRadius: 2,
    elevation: 2,
  },
});
