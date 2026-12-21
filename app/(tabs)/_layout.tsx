import { Tabs } from 'expo-router';
import { Platform, View, Image } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Circle, Rect } from 'react-native-svg';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { FontAwesome } from '@expo/vector-icons';
import { useAuth } from '../../hooks/useAuth';
import { User } from 'lucide-react-native';

export const unstable_settings = {
  anchor: 'index',
};

// Add proper type definitions for icon props
interface IconProps {
  color: string;
}

const HomeIcon = ({ color }: IconProps) => (
  <FontAwesome name="globe" size={24} color={color} />
);

const ExploreIcon = ({ color }: IconProps) => (
  <FontAwesome name="feed" size={24} color={color} />
);

const CreateIcon = ({ color }: IconProps) => (
  <Svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2}>
    <Path d="M12 5V19" stroke={color} strokeLinecap="round" strokeLinejoin="round" />
    <Path d="M5 12H19" stroke={color} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);

const ShortsIcon = ({ color }: IconProps) => (
  <Svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2}>
    <Path d="M2 8a4 4 0 0 1 4-4h12a4 4 0 0 1 4 4v8a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8Z" />
    <Path d="m9 9 6 3-6 3v-6z" />
  </Svg>
);

const ProfileIcon = ({ color }: IconProps) => {
  const { user } = useAuth();
  const avatarUri = user?.avatar && 
                    !user.avatar.includes('ui-avatars.com') && 
                    !user.avatar.includes('via.placeholder') && 
                    !user.avatar.includes('placehold.co') &&
                    !user.avatar.includes('webpreviews.co')
                    ? user.avatar : null;
  
  return (
    <View style={{
      width: 24,
      height: 24,
      borderRadius: 12,
      borderWidth: 1.8,
      borderColor: color,
      overflow: 'hidden',
      backgroundColor: avatarUri ? 'transparent' : '#f0f0f0',
      justifyContent: 'center',
      alignItems: 'center'
    }}>
      {avatarUri ? (
        <Image 
          source={{ uri: avatarUri }}
          style={{ 
            width: '100%',
            height: '100%'
          }}
        />
      ) : (
        <User size={14} color="#ccc" />
      )}
    </View>
  );
};

export default function TabLayout() {
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, Platform.OS === 'ios' ? 34 : 12);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: '#FFFFFF',
          borderTopWidth: 1,
          borderTopColor: '#EFEFEF',
          elevation: 0,
          shadowOpacity: 0,
          height: 56 + bottomInset,
          paddingBottom: bottomInset,
          paddingTop: 12,
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
          borderTopLeftRadius: 20,
          borderTopRightRadius: 20,
        },
        tabBarBackground: () => (
          <View 
            style={{ 
              backgroundColor: '#FFFFFF',
              position: 'absolute',
              bottom: 0,
              left: 0,
              right: 0,
              top: 0,
              borderTopLeftRadius: 20,
              borderTopRightRadius: 20,
            }} 
          />
        ),
        tabBarActiveTintColor: '#000000',
        tabBarInactiveTintColor: '#000000',
        tabBarShowLabel: false,
        tabBarButton: (props) => {
          const { accessibilityState, onPress, children } = props;
          const isSelected = accessibilityState?.selected;
          
          const animatedStyle = useAnimatedStyle(() => {
            return {
              opacity: withTiming(isSelected ? 1 : 0.7, {
                duration: 100,
              }),
            };
          });
          
          return (
            <Animated.View style={[{
              flex: 1,
              alignItems: 'center',
              justifyContent: 'center',
            }, animatedStyle]}>
              <View style={{
                width: '100%',
                alignItems: 'center',
              }}>
                <Animated.View onTouchEnd={onPress}>{children}</Animated.View>
              </View>
            </Animated.View>
          );
        },
      }}>
      <Tabs.Screen
        name="index"
        options={{
          tabBarIcon: ({ color }: { color: string }) => (
            <HomeIcon color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="explore-screen"
        options={{
          href: null,
        }}
      />

      <Tabs.Screen
        name="feed"
        options={{
          tabBarIcon: ({ color }: { color: string }) => (
            <ExploreIcon color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="feed-legacy"
        options={{
          href: null,
        }}
      />

      <Tabs.Screen
        name="create"
        options={{
          tabBarIcon: ({ color }: { color: string }) => (
            <CreateIcon color={color} />
          ),
        }}
      />
      
      <Tabs.Screen
        name="shorts"
        options={{
          tabBarIcon: ({ color }: { color: string }) => (
            <ShortsIcon color={color} />
          ),
        }}
      />

      <Tabs.Screen
        name="profile"
        options={{
          tabBarIcon: ({ color }: { color: string }) => (
            <ProfileIcon color={color} />
          ),
        }}
      />
    </Tabs>
  );
}