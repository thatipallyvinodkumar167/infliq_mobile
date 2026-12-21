import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Keyboard,
  Dimensions,
  Alert,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ChevronRight, Mail, Lock, Eye, EyeOff, X, Shield } from 'lucide-react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  interpolate,
  withSequence,
  withDelay,
  Easing,
} from 'react-native-reanimated';
import LottieView from 'lottie-react-native';
import { useAuth } from '../hooks/useAuth';
import { messagingAPI } from '../services/realtimeClient';
import { useTranslation } from '../hooks/useTranslation';
import { userAPI } from '../services/api';

const { width } = Dimensions.get('window');

export default function LoginScreen() {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);
  const router = useRouter();
  const { login, isLoading, checkAuthStatus } = useAuth();
  
  // Forgot password states
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [forgotPasswordEmail, setForgotPasswordEmail] = useState('');
  const [forgotPasswordOTP, setForgotPasswordOTP] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmNewPassword, setShowConfirmNewPassword] = useState(false);
  const [forgotPasswordStep, setForgotPasswordStep] = useState<'email' | 'otp' | 'password'>('email');
  const [isForgotPasswordLoading, setIsForgotPasswordLoading] = useState(false);

  // Animation values
  const formOpacity = useSharedValue(0);
  const formTranslateY = useSharedValue(30);
  const logoScale = useSharedValue(1);
  const logoTranslateY = useSharedValue(0);
  const errorShake = useSharedValue(0);

  // Start animations when component mounts
  React.useEffect(() => {
    formOpacity.value = withDelay(300, withTiming(1, { duration: 800 }));
    formTranslateY.value = withDelay(300, withTiming(0, { duration: 800 }));
    
    // Set up keyboard listeners to animate the logo
    const keyboardDidShowListener = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      () => {
        logoScale.value = withTiming(0.8, { duration: 300 });
        logoTranslateY.value = withTiming(-40, { duration: 300 });
        setIsKeyboardVisible(true);
      }
    );
    
    const keyboardDidHideListener = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => {
        logoScale.value = withTiming(1, { duration: 300 });
        logoTranslateY.value = withTiming(0, { duration: 300 });
        setIsKeyboardVisible(false);
      }
    );

    return () => {
      keyboardDidShowListener.remove();
      keyboardDidHideListener.remove();
    };
  }, []);

  const handleLogin = async () => {
    if (!email || !password) {
      Alert.alert('Error', 'Please enter both email and password');
      return;
    }

    try {
      const result = await login(email.trim(), password);
      
      if (result.success) {
        router.replace('/(tabs)');
      } else {
        // Shake animation for invalid credentials
        errorShake.value = withSequence(
          withTiming(-10, { duration: 50 }),
          withTiming(10, { duration: 50 }),
          withTiming(-10, { duration: 50 }),
          withTiming(10, { duration: 50 }),
          withTiming(0, { duration: 50 })
        );
        Alert.alert('Login Failed', result.error || 'Invalid credentials');
      }
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Login failed');
    }
  };

  const handleDevLogin = async (username: string) => {
    try {
      await messagingAPI.devLogin(username);
      await checkAuthStatus();
      router.replace('/(tabs)');
    } catch (error: any) {
      Alert.alert('Dev login failed', error?.message || 'Start the realtime service with dev logins enabled.');
    }
  };

  const navigateToSignup = () => {
    router.push('/signup');
  };

  // Forgot password handlers
  const handleForgotPassword = () => {
    setShowForgotPassword(true);
    setForgotPasswordStep('email');
    setForgotPasswordEmail('');
    setForgotPasswordOTP('');
    setNewPassword('');
    setConfirmNewPassword('');
  };

  const handleSendForgotPasswordOTP = async () => {
    if (!forgotPasswordEmail.trim()) {
      Alert.alert(t('common.error'), t('auth.emailRequired'));
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(forgotPasswordEmail.trim())) {
      Alert.alert(t('common.error'), t('auth.invalidEmail'));
      return;
    }

    setIsForgotPasswordLoading(true);
    try {
      await userAPI.sendForgotPasswordEmail(forgotPasswordEmail.trim());
      setForgotPasswordStep('otp');
      Alert.alert(t('success.success'), t('auth.otpSent'));
    } catch (error: any) {
      Alert.alert(t('common.error'), error.message || t('errors.generic'));
    } finally {
      setIsForgotPasswordLoading(false);
    }
  };

  const handleVerifyForgotPasswordOTP = async () => {
    if (!forgotPasswordOTP.trim()) {
      Alert.alert(t('common.error'), t('auth.otpRequired'));
      return;
    }

    setIsForgotPasswordLoading(true);
    try {
      await userAPI.verifyForgotPasswordCode({
        email: forgotPasswordEmail.trim(),
        code: forgotPasswordOTP.trim(),
      });
      setForgotPasswordStep('password');
      Alert.alert(t('success.success'), t('auth.otpVerified'));
    } catch (error: any) {
      Alert.alert(t('common.error'), error.message || t('auth.invalidOtp'));
    } finally {
      setIsForgotPasswordLoading(false);
    }
  };

  const handleResetPassword = async () => {
    if (!newPassword.trim() || !confirmNewPassword.trim()) {
      Alert.alert(t('common.error'), t('auth.passwordFieldsRequired'));
      return;
    }

    if (newPassword.length < 6) {
      Alert.alert(t('common.error'), t('auth.passwordTooShort'));
      return;
    }

    if (newPassword !== confirmNewPassword) {
      Alert.alert(t('common.error'), t('auth.passwordsDoNotMatch'));
      return;
    }

    setIsForgotPasswordLoading(true);
    try {
      await userAPI.resetPassword({
        email: forgotPasswordEmail.trim(),
        code: forgotPasswordOTP.trim(),
        newPassword: newPassword.trim(),
      });
      Alert.alert(t('success.success'), t('auth.passwordResetSuccess'), [
        {
          text: t('common.done'),
          onPress: () => {
            setShowForgotPassword(false);
            setForgotPasswordStep('email');
            setForgotPasswordEmail('');
            setForgotPasswordOTP('');
            setNewPassword('');
            setConfirmNewPassword('');
          },
        },
      ]);
    } catch (error: any) {
      Alert.alert(t('common.error'), error.message || t('auth.passwordResetFailed'));
    } finally {
      setIsForgotPasswordLoading(false);
    }
  };

  // Animated styles
  const formAnimatedStyle = useAnimatedStyle(() => {
    return {
      opacity: formOpacity.value,
      transform: [{ translateY: formTranslateY.value }],
    };
  });

  const logoAnimatedStyle = useAnimatedStyle(() => {
    return {
      transform: [
        { scale: logoScale.value },
        { translateY: logoTranslateY.value },
      ],
    };
  });

  const containerAnimatedStyle = useAnimatedStyle(() => {
    return {
      transform: [{ translateX: errorShake.value }],
    };
  });

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="dark" />
      <View style={styles.dismissKeyboard}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.keyboardAvoidingContainer}
        >
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{ flexGrow: 1, paddingBottom: 140 }}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            showsVerticalScrollIndicator={false}
          >
          <Animated.View style={[styles.logoContainer, logoAnimatedStyle]}>
            <LottieView
              source={require('../assets/images/world.json')}
              style={styles.logo}
              autoPlay
              loop
            />
            <Text style={styles.appTitle}>Infliq</Text>
            <Text style={styles.appTagline}>Connect. Share. Inspire.</Text>
          </Animated.View>

          <Animated.View
            style={[styles.formContainer, formAnimatedStyle, containerAnimatedStyle]}
          >
            <Text style={styles.welcomeText}>
              {t('auth.welcomeBack')}
            </Text>
            <Text style={styles.subtitleText}>
              {t('auth.loginToContinue')}
            </Text>

            <View style={styles.inputContainer}>
              <Mail size={20} color="#6B7280" style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                placeholder={t('auth.email')}
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                placeholderTextColor="#9CA3AF"
              />
            </View>

            <View style={styles.inputContainer}>
              <Lock size={20} color="#6B7280" style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                placeholder={t('auth.password')}
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
                placeholderTextColor="#9CA3AF"
              />
              <TouchableOpacity
                style={styles.showPasswordButton}
                onPress={() => setShowPassword(!showPassword)}
              >
                {showPassword ? (
                  <EyeOff size={20} color="#6B7280" />
                ) : (
                  <Eye size={20} color="#6B7280" />
                )}
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={styles.forgotPasswordButton}
              onPress={handleForgotPassword}
            >
              <Text style={styles.forgotPasswordText}>{t('auth.forgotPassword')}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.loginButton, isLoading && styles.loginButtonDisabled]}
              onPress={handleLogin}
              disabled={isLoading}
            >
              <Text style={styles.loginButtonText}>
                {isLoading ? t('auth.processing') : t('auth.login')}
              </Text>
              {!isLoading && <ChevronRight size={20} color="#FFFFFF" />}
            </TouchableOpacity>

           
         
            <View style={styles.signupContainer}>
              <Text style={styles.signupText}>{t('auth.dontHaveAccount')} </Text>
              <TouchableOpacity onPress={navigateToSignup}>
                <Text style={styles.signupButtonText}>{t('auth.signup')}</Text>
              </TouchableOpacity>
            </View>
          </Animated.View>
          </ScrollView>
        </KeyboardAvoidingView>
      </View>

      {/* Forgot Password Modal */}
      {showForgotPassword && (
        <View style={styles.modalOverlay}>
          <Pressable 
            style={styles.modalBackdrop}
            onPress={() => setShowForgotPassword(false)}
          />
          <Animated.View style={[styles.modalContainer, formAnimatedStyle]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{t('auth.resetPassword')}</Text>
              <TouchableOpacity
                onPress={() => setShowForgotPassword(false)}
                style={styles.modalCloseButton}
              >
                <X size={24} color="#6B7280" />
              </TouchableOpacity>
            </View>

            {forgotPasswordStep === 'email' && (
              <>
                <Text style={styles.modalSubtitle}>
                  {t('auth.enterEmailForOtp')}
                </Text>
                <View style={styles.inputContainer}>
                  <Mail size={20} color="#6B7280" style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    placeholder={t('auth.emailAddress')}
                    value={forgotPasswordEmail}
                    onChangeText={setForgotPasswordEmail}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    placeholderTextColor="#9CA3AF"
                  />
                </View>
                <TouchableOpacity
                  style={[styles.modalButton, isForgotPasswordLoading && styles.modalButtonDisabled]}
                  onPress={handleSendForgotPasswordOTP}
                  disabled={isForgotPasswordLoading}
                >
                  <Text style={styles.modalButtonText}>
                    {isForgotPasswordLoading ? t('auth.sending') : t('auth.sendOtp')}
                  </Text>
                </TouchableOpacity>
              </>
            )}

            {forgotPasswordStep === 'otp' && (
              <>
                <Text style={styles.modalSubtitle}>
                  {t('auth.enterOtpSent')} {forgotPasswordEmail}
                </Text>
                <View style={styles.inputContainer}>
                  <Shield size={20} color="#6B7280" style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    placeholder={t('auth.enterOtpCode')}
                    value={forgotPasswordOTP}
                    onChangeText={setForgotPasswordOTP}
                    keyboardType="number-pad"
                    placeholderTextColor="#9CA3AF"
                  />
                </View>
                <TouchableOpacity
                  style={[styles.modalButton, isForgotPasswordLoading && styles.modalButtonDisabled]}
                  onPress={handleVerifyForgotPasswordOTP}
                  disabled={isForgotPasswordLoading}
                >
                  <Text style={styles.modalButtonText}>
                    {isForgotPasswordLoading ? t('auth.verifying') : t('auth.verifyOtp')}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.backButton}
                  onPress={() => setForgotPasswordStep('email')}
                >
                  <Text style={styles.backButtonText}>{t('auth.backToEmail')}</Text>
                </TouchableOpacity>
              </>
            )}

            {forgotPasswordStep === 'password' && (
              <>
                <Text style={styles.modalSubtitle}>
                  {t('auth.enterNewPassword')}
                </Text>
                <View style={styles.inputContainer}>
                  <Lock size={20} color="#6B7280" style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    placeholder={t('auth.newPassword')}
                    value={newPassword}
                    onChangeText={setNewPassword}
                    secureTextEntry={!showNewPassword}
                    placeholderTextColor="#9CA3AF"
                  />
                  <TouchableOpacity
                    style={styles.showPasswordButton}
                    onPress={() => setShowNewPassword(!showNewPassword)}
                  >
                    {showNewPassword ? (
                      <EyeOff size={20} color="#6B7280" />
                    ) : (
                      <Eye size={20} color="#6B7280" />
                    )}
                  </TouchableOpacity>
                </View>
                <View style={styles.inputContainer}>
                  <Lock size={20} color="#6B7280" style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    placeholder={t('auth.confirmNewPassword')}
                    value={confirmNewPassword}
                    onChangeText={setConfirmNewPassword}
                    secureTextEntry={!showConfirmNewPassword}
                    placeholderTextColor="#9CA3AF"
                  />
                  <TouchableOpacity
                    style={styles.showPasswordButton}
                    onPress={() => setShowConfirmNewPassword(!showConfirmNewPassword)}
                  >
                    {showConfirmNewPassword ? (
                      <EyeOff size={20} color="#6B7280" />
                    ) : (
                      <Eye size={20} color="#6B7280" />
                    )}
                  </TouchableOpacity>
                </View>
                <TouchableOpacity
                  style={[styles.modalButton, isForgotPasswordLoading && styles.modalButtonDisabled]}
                  onPress={handleResetPassword}
                  disabled={isForgotPasswordLoading}
                >
                  <Text style={styles.modalButtonText}>
                    {isForgotPasswordLoading ? t('auth.resetting') : t('auth.resetPassword')}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.backButton}
                  onPress={() => setForgotPasswordStep('otp')}
                >
                  <Text style={styles.backButtonText}>{t('auth.backToOtp')}</Text>
                </TouchableOpacity>
              </>
            )}
          </Animated.View>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#D3E4FD',
  },
  dismissKeyboard: {
    flex: 1,
  },
  keyboardAvoidingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  logoContainer: {
    alignItems: 'center',
    marginBottom: 16,
  },
  logo: {
    width: 300,
    height: 300,
    marginBottom: 2,
  },
  appTitle: {
    fontSize: 32,
    fontWeight: '700',
    color: '#333',
    marginBottom: 5,
  },
  appTagline: {
    fontSize: 16,
    color: '#666',
  },
  formContainer: {
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
    backgroundColor: 'white',
    borderRadius: 20,
    padding: 24,
    marginBottom: 80,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 5,
  },
  welcomeText: {
    fontSize: 24,
    fontWeight: '700',
    color: '#333',
    marginBottom: 8,
    textAlign: 'center',
  },
  subtitleText: {
    fontSize: 16,
    color: '#666',
    marginBottom: 24,
    textAlign: 'center',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    paddingHorizontal: 12,
  },
  inputIcon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    paddingVertical: 15,
    color: '#1F2937',
    fontSize: 16,
  },
  showPasswordButton: {
    padding: 8,
  },
  forgotPasswordButton: {
    alignSelf: 'flex-end',
    marginBottom: 20,
  },
  forgotPasswordText: {
    color: '#3B82F6',
    fontSize: 14,
    fontWeight: '500',
  },
  loginButton: {
    backgroundColor: '#3B82F6',
    borderRadius: 12,
    paddingVertical: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 3,
  },
  loginButtonText: {
    color: 'white',
    fontSize: 18,
    fontWeight: '600',
    marginRight: 8,
  },
  loginButtonDisabled: {
    opacity: 0.6,
  },
  modalOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1000,
  },
  modalBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  modalContainer: {
    width: '90%',
    maxWidth: 400,
    backgroundColor: 'white',
    borderRadius: 20,
    padding: 24,
    marginBottom: 80,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 10,
    zIndex: 1001,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#333',
  },
  modalCloseButton: {
    padding: 4,
  },
  modalSubtitle: {
    fontSize: 14,
    color: '#666',
    marginBottom: 20,
    textAlign: 'center',
    lineHeight: 20,
  },
  modalButton: {
    backgroundColor: '#3B82F6',
    borderRadius: 12,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 8,
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 3,
  },
  modalButtonDisabled: {
    opacity: 0.6,
  },
  modalButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  backButton: {
    marginTop: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  backButtonText: {
    color: '#3B82F6',
    fontSize: 14,
    fontWeight: '500',
  },
  dividerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 24,
  },
  divider: {
    flex: 1,
    height: 1,
    backgroundColor: '#E5E7EB',
  },
  dividerText: {
    marginHorizontal: 10,
    color: '#6B7280',
    fontWeight: '500',
  },
  socialButtonsContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginBottom: 24,
  },
  socialButton: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: 'white',
    justifyContent: 'center',
    alignItems: 'center',
    marginHorizontal: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  socialIcon: {
    width: 24,
    height: 24,
  },
  signupContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  signupText: {
    color: '#6B7280',
    fontSize: 14,
  },
  signupButtonText: {
    color: '#3B82F6',
    fontSize: 14,
    fontWeight: '600',
  },
}); 