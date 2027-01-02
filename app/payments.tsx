import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { CreditCard, RefreshCw } from 'lucide-react-native';
import { ChevronLeft } from '../components/ui/arrows';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../hooks/useAuth';
import { paymentsV2Api } from '../services/infliqApi';
import { validatePaymentOrder } from '../services/validation';
import { fx, infliqFonts, useTheme } from '../theme';

type Purpose = 'creator_tip' | 'subscription' | 'boost' | 'badge';

interface OrderItem {
  id: string;
  txnid?: string;
  amount_minor?: number;
  amountMinor?: number;
  purpose?: string;
  status?: string;
  created_at?: string;
  createdAt?: string;
}

export default function PaymentsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const { user } = useAuth();

  const [amountText, setAmountText] = useState('199');
  const [purpose, setPurpose] = useState<Purpose>('badge');
  const [firstname, setFirstname] = useState(user?.name || user?.username || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState(user?.phoneNumber || '');
  const [submitting, setSubmitting] = useState(false);

  const [orders, setOrders] = useState<OrderItem[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(true);

  const loadOrders = useCallback(async () => {
    setLoadingOrders(true);
    try {
      const res: any = await paymentsV2Api.listOrders();
      const list: OrderItem[] = Array.isArray(res?.orders) ? res.orders : [];
      setOrders(list);
    } catch (err: any) {
      Alert.alert('Orders Error', err?.message || 'Unable to load payment history.');
    } finally {
      setLoadingOrders(false);
    }
  }, []);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const handleCheckout = async () => {
    const amountInr = Number(amountText);
    const check = validatePaymentOrder({
      amount: amountInr,
      productinfo: purpose,
      email,
      phone,
    });
    if (!check.valid) {
      Alert.alert('Validation Error', check.error!);
      return;
    }
    if (!firstname.trim()) {
      Alert.alert('Validation Error', 'Name is required.');
      return;
    }
    if (!email.trim() || !phone.trim()) {
      Alert.alert('Validation Error', 'Email and phone number are required for Easebuzz checkout.');
      return;
    }

    setSubmitting(true);
    try {
      const res: any = await paymentsV2Api.createOrder({
        amountMinor: Math.round(amountInr * 100),
        purpose,
        firstname: firstname.trim(),
        email: email.trim(),
        phone: phone.trim(),
      });
      await loadOrders();
      const paymentUrl = res?.checkout?.paymentUrl || res?.paymentUrl;
      if (paymentUrl) {
        await Linking.openURL(paymentUrl);
      } else {
        Alert.alert('Order Created', `Order ${res?.order?.id || ''} initiated.`);
      }
    } catch (err: any) {
      Alert.alert('Payment Failed', err?.message || 'Unable to initiate payment order.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOrderActions = (order: OrderItem) => {
    Alert.alert(`Order ${order.txnid || order.id}`, `Status: ${order.status || 'created'}`, [
      {
        text: 'Order Details',
        onPress: async () => {
          try {
            const res: any = await paymentsV2Api.getOrder(order.id);
            const o = res?.order ?? res;
            Alert.alert(
              'Order Details',
              `ID: ${o.id}\nStatus: ${o.status}\nAmount: ₹${((o.amount_minor ?? o.amountMinor ?? 0) / 100).toFixed(2)}`,
            );
          } catch (err: any) {
            Alert.alert('Error', err?.message || 'Unable to load order details.');
          }
        },
      },
      {
        text: 'Verify Payment',
        onPress: async () => {
          try {
            await paymentsV2Api.verifyOrder(order.id, { easepayid: order.txnid || order.id, status: 'success' });
            await loadOrders();
            Alert.alert('Verified', 'Payment order verified.');
          } catch (err: any) {
            Alert.alert('Verify Failed', err?.message || 'Unable to verify payment.');
          }
        },
      },
      {
        text: 'Refund Order',
        style: 'destructive',
        onPress: async () => {
          try {
            await paymentsV2Api.refundOrder(order.id, 'User requested refund');
            await loadOrders();
            Alert.alert('Refunded', 'Refund request submitted.');
          } catch (err: any) {
            Alert.alert('Refund Failed', err?.message || 'Unable to refund order.');
          }
        },
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const bg = theme.isDark ? theme.colors.surfaceDefault : '#FFFFFF';
  const cardBg = theme.isDark ? theme.colors.surfaceCard : '#F9FAFB';
  const textPrimary = theme.isDark ? theme.colors.textPrimary : '#101828';
  const textSecondary = theme.isDark ? theme.colors.textSecondary : '#667085';
  const borderCol = theme.isDark ? theme.colors.borderDefault : '#EAECF0';

  return (
    <View style={[styles.root, { backgroundColor: bg, paddingTop: Math.max(insets.top, fx(16)) }]}>
      <StatusBar barStyle={theme.isDark ? 'light-content' : 'dark-content'} />

      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.iconBtn} accessibilityLabel="Back">
          <ChevronLeft size={22} color={textPrimary} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: textPrimary }]}>Payments & Orders</Text>
        <Pressable onPress={loadOrders} style={styles.iconBtn} accessibilityLabel="Refresh orders">
          <RefreshCw size={18} color={textPrimary} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={[styles.card, { backgroundColor: cardBg, borderColor: borderCol }]}>
          <Text style={[styles.sectionTitle, { color: textPrimary }]}>New Easebuzz Payment</Text>

          <View style={styles.purposeRow}>
            {(['badge', 'boost', 'subscription', 'creator_tip'] as Purpose[]).map((p) => (
              <Pressable
                key={p}
                onPress={() => setPurpose(p)}
                style={[styles.pill, purpose === p && styles.pillActive]}
              >
                <Text style={[styles.pillText, purpose === p && styles.pillTextActive]}>
                  {p.replace('_', ' ')}
                </Text>
              </Pressable>
            ))}
          </View>

          <TextInput
            value={amountText}
            onChangeText={setAmountText}
            keyboardType="numeric"
            placeholder="Amount (INR)"
            placeholderTextColor={textSecondary}
            style={[styles.input, { color: textPrimary, borderColor: borderCol }]}
          />
          <TextInput
            value={firstname}
            onChangeText={setFirstname}
            placeholder="Full name"
            placeholderTextColor={textSecondary}
            style={[styles.input, { color: textPrimary, borderColor: borderCol }]}
          />
          <TextInput
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            placeholder="Email address"
            placeholderTextColor={textSecondary}
            style={[styles.input, { color: textPrimary, borderColor: borderCol }]}
          />
          <TextInput
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            placeholder="Mobile number"
            placeholderTextColor={textSecondary}
            style={[styles.input, { color: textPrimary, borderColor: borderCol }]}
          />

          <TouchableOpacity
            onPress={submitting ? undefined : handleCheckout}
            style={[styles.payBtn, submitting && { opacity: 0.65 }]}
          >
            <CreditCard size={18} color="#FFFFFF" />
            <Text style={styles.payBtnText}>{submitting ? 'Initiating...' : 'Pay with Easebuzz'}</Text>
          </TouchableOpacity>
        </View>

        <Text style={[styles.sectionTitle, { color: textPrimary, marginTop: fx(8) }]}>
          Payment History ({orders.length})
        </Text>

        {loadingOrders ? (
          <ActivityIndicator size="small" color="#5F03FF" style={{ marginVertical: fx(24) }} />
        ) : orders.length === 0 ? (
          <Text style={[styles.emptyText, { color: textSecondary }]}>No payment orders yet.</Text>
        ) : (
          orders.map((o) => {
            const minor = o.amount_minor ?? o.amountMinor ?? 0;
            return (
              <Pressable
                key={o.id}
                onPress={() => handleOrderActions(o)}
                style={[styles.orderRow, { backgroundColor: cardBg, borderColor: borderCol }]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[styles.orderTitle, { color: textPrimary }]}>
                    {o.purpose || 'Payment'} · ₹{(minor / 100).toFixed(2)}
                  </Text>
                  <Text style={[styles.orderMeta, { color: textSecondary }]}>
                    {o.txnid || o.id}
                  </Text>
                </View>
                <Text style={[styles.orderStatus, { color: '#5F03FF' }]}>{o.status || 'created'}</Text>
              </Pressable>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: fx(16),
    paddingBottom: fx(12),
  },
  iconBtn: {
    width: fx(40),
    height: fx(40),
    borderRadius: fx(20),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.06)',
  },
  headerTitle: { fontFamily: infliqFonts.bold, fontSize: fx(18) },
  content: { padding: fx(16), gap: fx(12), paddingBottom: fx(40) },
  card: { borderRadius: fx(16), borderWidth: 1, padding: fx(16), gap: fx(10) },
  sectionTitle: { fontFamily: infliqFonts.bold, fontSize: fx(15) },
  purposeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: fx(8) },
  pill: { paddingHorizontal: fx(12), paddingVertical: fx(6), borderRadius: fx(16), backgroundColor: '#EAECF0' },
  pillActive: { backgroundColor: '#5F03FF' },
  pillText: { fontFamily: infliqFonts.medium, fontSize: fx(12), color: '#344054', textTransform: 'capitalize' },
  pillTextActive: { color: '#FFFFFF' },
  input: {
    borderWidth: 1,
    borderRadius: fx(12),
    paddingHorizontal: fx(12),
    paddingVertical: fx(10),
    fontFamily: infliqFonts.regular,
    fontSize: fx(14),
  },
  payBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: fx(8),
    backgroundColor: '#5F03FF',
    borderRadius: fx(12),
    paddingVertical: fx(13),
    marginTop: fx(4),
  },
  payBtnText: { fontFamily: infliqFonts.semiBold, fontSize: fx(15), color: '#FFFFFF' },
  emptyText: { fontFamily: infliqFonts.regular, fontSize: fx(13), textAlign: 'center', paddingVertical: fx(24) },
  orderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: fx(14),
    padding: fx(14),
    gap: fx(10),
  },
  orderTitle: { fontFamily: infliqFonts.semiBold, fontSize: fx(14), textTransform: 'capitalize' },
  orderMeta: { fontFamily: infliqFonts.regular, fontSize: fx(11.5), marginTop: fx(2) },
  orderStatus: { fontFamily: infliqFonts.bold, fontSize: fx(12), textTransform: 'uppercase' },
});
