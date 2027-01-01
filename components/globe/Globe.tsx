import React, { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { GLOBE_THUMBS } from '../../data/globeThumbs';
import type { PulsePlace } from '../../data/pulseEvents';
import { globePage } from './globePage';

export interface GlobeHandle {
  fly: (lat: number, lng: number, zoom: number) => void;
  zoom: (factor: number) => void;
  reset: () => void;
}

interface Props {
  places: PulsePlace[];
  paused: boolean;
  /** False while the globe is off screen, so it uses no battery. */
  running: boolean;
  onPress: (keys: string[]) => void;
}

const ORIGIN = 'https://globe.infliq.local';
let page: string | null = null;

/** The website's globe, drawn by a page that is built into the app and never loads another address. */
export const Globe = forwardRef<GlobeHandle, Props>(function Globe({ places, paused, running, onPress }, ref) {
  const web = useRef<WebView<object>>(null);
  const [ready, setReady] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const source = useMemo(() => ({ html: (page ??= globePage(GLOBE_THUMBS, '#13197D')), baseUrl: ORIGIN }), []);
  const call = (code: string) => web.current?.injectJavaScript(`window.globe&&window.globe.${code};true;`);

  const data = useMemo(
    () =>
      JSON.stringify(
        places.map((p) => ({
          key: p.key,
          name: p.name,
          lat: p.lat,
          lng: p.lng,
          count: p.events.length,
          month: p.events[0].month,
          day: p.events[0].day,
          thumbs: p.events.map((e) => e.thumb).filter(Boolean).slice(0, 3),
        })),
      ),
    [places],
  );

  useEffect(() => {
    if (ready) call(`setPlaces(${data})`);
  }, [ready, data]);
  useEffect(() => {
    if (ready) call(`setPaused(${paused})`);
  }, [ready, paused]);
  useEffect(() => {
    if (ready) call(`setRunning(${running})`);
  }, [ready, running]);

  useImperativeHandle(ref, () => ({
    fly: (lat, lng, zoom) => call(`fly(${lat},${lng},${zoom})`),
    zoom: (factor) => call(`zoom(${factor})`),
    reset: () => call('reset()'),
  }));

  const onMessage = (e: WebViewMessageEvent) => {
    try {
      const m = JSON.parse(e.nativeEvent.data);
      if (m.type === 'ready') setReady(true);
      if (m.type === 'tap' && Array.isArray(m.keys)) onPress(m.keys.map(String));
    } catch {
      // Not one of our messages.
    }
  };
  // Android may stop the page to free memory; start it again.
  const restart = () => {
    setReady(false);
    setAttempt((n) => n + 1);
  };

  return (
    <View style={styles.fill} accessible accessibilityLabel={`Globe with events in ${places.length} places. The same places are listed below it.`}>
      <WebView<object>
        key={attempt}
        ref={web}
        source={source}
        originWhitelist={['*']}
        onShouldStartLoadWithRequest={(r) => r.url === 'about:blank' || r.url.startsWith(ORIGIN)}
        onMessage={onMessage}
        onRenderProcessGone={restart}
        onContentProcessDidTerminate={restart}
        style={styles.web}
        scrollEnabled={false}
        overScrollMode="never"
        bounces={false}
        showsVerticalScrollIndicator={false}
        showsHorizontalScrollIndicator={false}
        setSupportMultipleWindows={false}
        allowFileAccess={false}
        domStorageEnabled={false}
        textZoom={100}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  fill: { flex: 1 },
  web: { flex: 1, backgroundColor: 'transparent' },
});
