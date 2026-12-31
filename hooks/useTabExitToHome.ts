import { useCallback, useMemo, useRef } from 'react';
import { BackHandler, PanResponder } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';

interface UseTabExitToHomeOptions {
  /** Return true if an overlay/modal was closed and navigation should stay on the current screen. */
  onBeforeExit?: () => boolean;
  /** Optional custom exit handler (e.g. Discard confirmation). Defaults to navigating to Home. */
  onExit?: () => void;
}

/**
 * Handles Android hardware Back and left-edge swipe-back on main tab screens
 * (Shorts, Vision, Profile, Create) so exiting returns cleanly to Home (`/(tabs)/explore-screen`).
 */
export function useTabExitToHome(options?: UseTabExitToHomeOptions) {
  const router = useRouter();
  const onBeforeExitRef = useRef(options?.onBeforeExit);
  const onExitRef = useRef(options?.onExit);
  onBeforeExitRef.current = options?.onBeforeExit;
  onExitRef.current = options?.onExit;

  const triggerExit = useCallback(() => {
    if (onBeforeExitRef.current?.()) {
      return true;
    }
    if (onExitRef.current) {
      onExitRef.current();
    } else {
      router.navigate('/(tabs)/explore-screen' as never);
    }
    return true;
  }, [router]);

  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', triggerExit);
      return () => sub.remove();
    }, [triggerExit]),
  );

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) =>
          g.x0 < 56 && g.dx > 22 && Math.abs(g.dx) > Math.abs(g.dy) * 1.3,
        onPanResponderRelease: (_, g) => {
          if (g.x0 < 56 && g.dx > 50) {
            triggerExit();
          }
        },
      }),
    [triggerExit],
  );

  return { triggerExit, panHandlers: panResponder.panHandlers };
}
