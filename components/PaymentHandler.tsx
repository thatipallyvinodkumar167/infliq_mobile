import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable, Alert, ActivityIndicator } from 'react-native';
import { CreditCard, Smartphone, DollarSign, Shield, CheckCircle } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';

interface PaymentHandlerProps {
  amount: number;
  currency: string;
  description: string;
  onSuccess: (paymentId: string) => void;
  onFailure: (error: string) => void;
  onCancel: () => void;
}

interface PaymentMethod {
  id: string;
  name: string;
  icon: React.ReactNode;
  colors: [string, string];
  description: string;
}

const PaymentHandler: React.FC<PaymentHandlerProps> = ({
  amount,
  currency,
  description,
  onSuccess,
  onFailure,
  onCancel,
}) => {
  const [isProcessing, setIsProcessing] = useState(false);
  const [selectedMethod, setSelectedMethod] = useState<string | null>(null);

  const paymentMethods: PaymentMethod[] = [
    {
      id: 'razorpay',
      name: 'Razorpay',
      icon: <CreditCard size={24} color="#fff" />,
      colors: ['#3b82f6', '#2563eb'],
      description: 'Credit/Debit Card, UPI, Netbanking',
    },
    {
      id: 'upi',
      name: 'UPI Payment',
      icon: <Smartphone size={24} color="#fff" />,
      colors: ['#10b981', '#059669'],
      description: 'Google Pay, PhonePe, Paytm',
    },
    {
      id: 'card',
      name: 'Card Payment',
      icon: <CreditCard size={24} color="#fff" />,
      colors: ['#8b5cf6', '#7c3aed'],
      description: 'Visa, Mastercard, Rupay',
    },
  ];

  // Simulate payment processing (replace with actual payment gateway)
  const processPayment = async (methodId: string) => {
    setIsProcessing(true);
    setSelectedMethod(methodId);

    try {
      // Simulate payment processing delay
      await new Promise(resolve => setTimeout(resolve, 2000));

      // Simulate payment gateway integration
      const paymentResult = await simulatePaymentGateway(methodId, amount);

      if (paymentResult.success) {
        Alert.alert(
          '✅ Payment Successful!',
          `Payment of ${currency}${amount} completed successfully.`,
          [
            {
              text: 'Continue',
              onPress: () => onSuccess(paymentResult.paymentId),
            },
          ]
        );
      } else {
        throw new Error(paymentResult.error || 'Payment failed');
      }
    } catch (error: any) {
      Alert.alert(
        '❌ Payment Failed',
        error.message || 'Payment could not be processed. Please try again.',
        [
          { text: 'Retry', onPress: () => setIsProcessing(false) },
          { text: 'Cancel', onPress: onCancel },
        ]
      );
      onFailure(error?.message || 'Payment failed');
    } finally {
      setIsProcessing(false);
      setSelectedMethod(null);
    }
  };

  // Simulate payment gateway (replace with actual Razorpay/Stripe integration)
  const simulatePaymentGateway = async (methodId: string, amount: number) => {
    // This would be replaced with actual payment gateway code
    console.log(`Processing payment: ${methodId}, Amount: ${amount}`);
    
    // Simulate success/failure (90% success rate for demo)
    const isSuccess = Math.random() > 0.1;
    
    if (isSuccess) {
      return {
        success: true,
        paymentId: `pay_${Date.now()}_${methodId}`,
        transactionId: `txn_${Date.now()}`,
        method: methodId,
        amount,
        currency: 'INR',
      };
    } else {
      return {
        success: false,
        error: 'Payment gateway error. Please try again.',
      };
    }
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Complete Payment</Text>
        <Text style={styles.subtitle}>{description}</Text>
      </View>

      {/* Amount Display */}
      <View style={styles.amountContainer}>
        <LinearGradient
          colors={['#f59e0b', '#d97706']}
          style={styles.amountGradient}
        >
          <DollarSign size={32} color="#fff" />
          <View style={styles.amountInfo}>
            <Text style={styles.amountText}>{currency}{amount.toLocaleString()}</Text>
            <Text style={styles.amountDescription}>Innovation Publication Fee</Text>
          </View>
        </LinearGradient>
      </View>

      {/* Payment Methods */}
      <View style={styles.paymentMethods}>
        <Text style={styles.methodsTitle}>Choose Payment Method</Text>
        
        {paymentMethods.map((method) => (
          <Pressable
            key={method.id}
            style={[
              styles.paymentMethod,
              selectedMethod === method.id && styles.paymentMethodProcessing
            ]}
            onPress={() => processPayment(method.id)}
            disabled={isProcessing}
          >
            <LinearGradient
              colors={method.colors}
              style={styles.paymentMethodGradient}
            >
              {isProcessing && selectedMethod === method.id ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                method.icon
              )}
              <View style={styles.methodInfo}>
                <Text style={styles.methodName}>{method.name}</Text>
                <Text style={styles.methodDescription}>{method.description}</Text>
              </View>
            </LinearGradient>
          </Pressable>
        ))}
      </View>

      {/* Security Info */}
      <View style={styles.securityInfo}>
        <Shield size={16} color="#10b981" />
        <Text style={styles.securityText}>
          Your payment is secured with 256-bit SSL encryption
        </Text>
      </View>

      {/* Cancel Button */}
      <Pressable 
        style={styles.cancelButton} 
        onPress={onCancel}
        disabled={isProcessing}
      >
        <Text style={styles.cancelText}>Cancel</Text>
      </Pressable>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    padding: 16,
  },
  header: {
    alignItems: 'center',
    marginBottom: 24,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#6b7280',
    textAlign: 'center',
    lineHeight: 22,
  },
  amountContainer: {
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 32,
  },
  amountGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 24,
    gap: 16,
  },
  amountInfo: {
    flex: 1,
  },
  amountText: {
    fontSize: 32,
    fontWeight: '700',
    color: '#fff',
    marginBottom: 4,
  },
  amountDescription: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.9)',
  },
  paymentMethods: {
    marginBottom: 24,
  },
  methodsTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 16,
  },
  paymentMethod: {
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  paymentMethodProcessing: {
    opacity: 0.7,
  },
  paymentMethodGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 20,
    gap: 16,
  },
  methodInfo: {
    flex: 1,
  },
  methodName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 2,
  },
  methodDescription: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.8)',
  },
  securityInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 24,
    padding: 12,
    backgroundColor: '#ecfdf5',
    borderRadius: 8,
  },
  securityText: {
    fontSize: 12,
    color: '#166534',
    fontWeight: '500',
  },
  cancelButton: {
    paddingVertical: 12,
    alignItems: 'center',
  },
  cancelText: {
    fontSize: 16,
    color: '#6b7280',
    fontWeight: '500',
  },
});

export default PaymentHandler; 