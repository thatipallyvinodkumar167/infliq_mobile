import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { Image, type ImageSource } from 'expo-image';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import { runOnJS } from 'react-native-reanimated';
import { Globe, MapPin, Maximize2, Minimize2, Minus, Pause, Play, Plus, Search } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  GEO_CITIES,
  GEO_CONTINENTS,
  GEO_COUNTRIES,
  type GeoCity,
  type GeoContinent,
  type GeoCountry,
  type GeoLevel,
} from '../../data/geoHierarchy';
import { PREVIOUS_EVENTS } from '../../data/globeLocations';
import { useEventsBooking } from '../../hooks/useEventsBooking';
import { fx, infliqFonts, useTheme } from '../../theme';
import { CityEventBottomSheet } from './CityEventBottomSheet';
import { FloatingEventCards, type FloatingGlobeCardItem } from './FloatingEventCards';
import { GeographicBreadcrumb, type BreadcrumbCrumb } from './GeographicBreadcrumb';
import { Rotating3DGlobeCanvas } from './Rotating3DGlobeCanvas';

interface InteractiveGlobeMapProps {
  mapSource: ImageSource;
  mapStyle: any;
  bottomOffset: number;
  children?: React.ReactNode;
}

const MIN_ZOOM = 0.85;
const MAX_ZOOM = 2.45;
const STAGE_HEIGHT = fx(330);

export function InteractiveGlobeMap({ bottomOffset }: InteractiveGlobeMapProps) {
  const { width: screenWidth } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const { bookedIds, bookEvent } = useEventsBooking();

  const [level, setLevel] = useState<GeoLevel>('world');
  const [selectedContinent, setSelectedContinent] = useState<GeoContinent | null>(null);
  const [selectedCountry, setSelectedCountry] = useState<GeoCountry | null>(null);
  const [selectedCity, setSelectedCity] = useState<GeoCity | null>(null);
  const [highlightedEventId, setHighlightedEventId] = useState<string | null>(null);

  const [rotLon, setRotLon] = useState(40);
  const [rotLat, setRotLat] = useState(18);
  const [zoom, setZoom] = useState(1);
  const [paused, setPaused] = useState(false);
  const [fullScreen, setFullScreen] = useState(false);
  const [query, setQuery] = useState('');

  // Refs prevent stale closures inside the 60fps animation loop & gesture callbacks
  const isDraggingRef = useRef(false);
  const pausedRef = useRef(false);
  const levelRef = useRef<GeoLevel>('world');
  const rotLonRef = useRef(40);
  const rotLatRef = useRef(18);
  const zoomRef = useRef(1);
  const dragStartRef = useRef({ lon: 40, lat: 18 });
  const pinchStartZoomRef = useRef(1);
  const cameraTargetRef = useRef<{ lon: number; lat: number; zoom: number } | null>(null);

  pausedRef.current = paused;
  levelRef.current = level;

  const flyTo = (lon: number, lat: number, targetZoom: number) => {
    cameraTargetRef.current = { lon, lat, zoom: targetZoom };
  };

  // Continuous 360° left-to-right rotation + smooth camera flight interpolation
  useEffect(() => {
    let rafId = 0;
    let lastTime = Date.now();

    const tick = () => {
      const now = Date.now();
      const dt = Math.min(50, now - lastTime);
      lastTime = now;

      const tgt = cameraTargetRef.current;
      if (tgt && !isDraggingRef.current) {
        let diffLon = tgt.lon - rotLonRef.current;
        if (diffLon > 180) diffLon -= 360;
        if (diffLon < -180) diffLon += 360;
        const diffLat = tgt.lat - rotLatRef.current;
        const diffZoom = tgt.zoom - zoomRef.current;

        const nextLon = Math.abs(diffLon) < 0.25 ? tgt.lon : rotLonRef.current + diffLon * 0.16;
        const nextLat = Math.abs(diffLat) < 0.25 ? tgt.lat : rotLatRef.current + diffLat * 0.16;
        const nextZoom = Math.abs(diffZoom) < 0.01 ? tgt.zoom : zoomRef.current + diffZoom * 0.16;

        rotLonRef.current = nextLon;
        rotLatRef.current = nextLat;
        zoomRef.current = nextZoom;

        setRotLon(nextLon);
        setRotLat(nextLat);
        setZoom(nextZoom);

        if (
          Math.abs(diffLon) < 0.25 &&
          Math.abs(diffLat) < 0.25 &&
          Math.abs(diffZoom) < 0.01
        ) {
          cameraTargetRef.current = null;
        }
      } else if (!isDraggingRef.current && !pausedRef.current && levelRef.current === 'world') {
        // Rotate continuously from left to right only in World view
        let next = rotLonRef.current - dt * 0.024;
        if (next < -180) next += 360;
        rotLonRef.current = next;
        setRotLon(next);
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // JS-side gesture handlers called safely via runOnJS
  const onPanBegin = () => {
    isDraggingRef.current = true;
    cameraTargetRef.current = null;
    dragStartRef.current = { lon: rotLonRef.current, lat: rotLatRef.current };
  };

  const onPanUpdate = (dx: number, dy: number) => {
    const nextLon = ((dragStartRef.current.lon + dx * 0.42 + 540) % 360) - 180;
    const nextLat = Math.max(-55, Math.min(55, dragStartRef.current.lat - dy * 0.28));
    rotLonRef.current = nextLon;
    rotLatRef.current = nextLat;
    setRotLon(nextLon);
    setRotLat(nextLat);
  };

  const onPanEnd = () => {
    isDraggingRef.current = false;
  };

  const onPinchBegin = () => {
    cameraTargetRef.current = null;
    pinchStartZoomRef.current = zoomRef.current;
  };

  const onPinchUpdate = (scaleFactor: number) => {
    const next = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, +(pinchStartZoomRef.current * scaleFactor).toFixed(2)));
    zoomRef.current = next;
    setZoom(next);
  };

  const panGesture = useMemo(
    () =>
      Gesture.Pan()
        .minDistance(10)
        .onStart(() => {
          runOnJS(onPanBegin)();
        })
        .onUpdate((e) => {
          runOnJS(onPanUpdate)(e.translationX, e.translationY);
        })
        .onFinalize(() => {
          runOnJS(onPanEnd)();
        }),
    [],
  );

  const pinchGesture = useMemo(
    () =>
      Gesture.Pinch()
        .onStart(() => {
          runOnJS(onPinchBegin)();
        })
        .onUpdate((e) => {
          runOnJS(onPinchUpdate)(e.scale);
        }),
    [],
  );

  const composedGesture = useMemo(
    () => Gesture.Simultaneous(panGesture, pinchGesture),
    [panGesture, pinchGesture],
  );

  // Navigation handlers for World -> Continent -> Country -> City
  const goWorld = () => {
    setLevel('world');
    setSelectedContinent(null);
    setSelectedCountry(null);
    setSelectedCity(null);
    setHighlightedEventId(null);
    flyTo(rotLonRef.current, 18, 1);
  };

  const goContinent = (cont: GeoContinent) => {
    setLevel('continent');
    setSelectedContinent(cont);
    setSelectedCountry(null);
    setSelectedCity(null);
    setHighlightedEventId(null);
    flyTo(cont.lon, cont.lat, 1.3);
  };

  const goCountry = (country: GeoCountry) => {
    const cont = GEO_CONTINENTS.find((c) => c.id === country.continentId) ?? null;
    setLevel('country');
    setSelectedContinent(cont);
    setSelectedCountry(country);
    setSelectedCity(null);
    setHighlightedEventId(null);
    flyTo(country.lon, country.lat, 1.62);
  };

  const goCity = (city: GeoCity, eventId?: string) => {
    const cont = GEO_CONTINENTS.find((c) => c.id === city.continentId) ?? null;
    const country = GEO_COUNTRIES.find((c) => c.id === city.countryId) ?? null;
    setLevel('city');
    setSelectedContinent(cont);
    setSelectedCountry(country);
    setSelectedCity(city);
    setHighlightedEventId(eventId ?? null);
    flyTo(city.lon, city.lat, 2.05);
  };

  const breadcrumbs = useMemo<BreadcrumbCrumb[]>(() => {
    const list: BreadcrumbCrumb[] = [{ key: 'world', label: 'World', onPress: goWorld }];
    if (selectedContinent) {
      list.push({
        key: selectedContinent.id,
        label: selectedContinent.name,
        onPress: () => goContinent(selectedContinent),
      });
    }
    if (selectedCountry) {
      list.push({
        key: selectedCountry.id,
        label: selectedCountry.name,
        onPress: () => goCountry(selectedCountry),
      });
    }
    if (selectedCity) {
      list.push({
        key: selectedCity.id,
        label: selectedCity.name,
        onPress: () => goCity(selectedCity),
      });
    }
    return list;
  }, [selectedContinent, selectedCountry, selectedCity]);

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const conts = GEO_CONTINENTS.filter((c) => c.name.toLowerCase().includes(q)).map((c) => ({
      id: `cont-${c.id}`,
      label: c.name,
      sub: 'Continent',
      onPress: () => {
        setQuery('');
        goContinent(c);
      },
    }));
    const countries = GEO_COUNTRIES.filter((c) => c.name.toLowerCase().includes(q)).map((c) => ({
      id: `cty-${c.id}`,
      label: c.name,
      sub: 'Country',
      onPress: () => {
        setQuery('');
        goCountry(c);
      },
    }));
    const cities = GEO_CITIES.filter((c) => c.name.toLowerCase().includes(q)).map((c) => ({
      id: `city-${c.id}`,
      label: c.name,
      sub: `${c.events.length} events`,
      onPress: () => {
        setQuery('');
        goCity(c);
      },
    }));
    const matchedEvents = GEO_CITIES.flatMap((c) =>
      c.events
        .filter((ev) => ev.title.toLowerCase().includes(q) || ev.category.toLowerCase().includes(q))
        .map((ev) => ({
          id: `ev-${ev.id}`,
          label: ev.title,
          sub: `${c.name} · ${ev.date}`,
          onPress: () => {
            setQuery('');
            goCity(c, ev.id);
          },
        })),
    );
    return [...cities, ...countries, ...conts, ...matchedEvents].slice(0, 6);
  }, [query]);

  // Project lat/lon onto 3D sphere and stage coordinates
  const baseGlobeSize = Math.min(screenWidth - fx(64), fx(308));
  const renderedGlobeSize = baseGlobeSize * zoom;
  const radius = renderedGlobeSize / 2;
  const stageOriginX = (screenWidth - renderedGlobeSize) / 2;
  const stageOriginY = (STAGE_HEIGHT - renderedGlobeSize) / 2;

  const projectPoint = (lat: number, lon: number) => {
    const rad = Math.PI / 180;
    const rLat = rotLat * rad;
    const phi = lat * rad;
    const dLambda = (lon - rotLon) * rad;
    const x3 = Math.cos(phi) * Math.sin(dLambda);
    const y3 =
      Math.sin(phi) * Math.cos(rLat) - Math.cos(phi) * Math.cos(dLambda) * Math.sin(rLat);
    const z3 =
      Math.sin(phi) * Math.sin(rLat) + Math.cos(phi) * Math.cos(dLambda) * Math.cos(rLat);
    const localX = radius + x3 * radius * 0.88;
    const localY = radius - y3 * radius * 0.88;
    return {
      x: localX,
      y: localY,
      stageX: stageOriginX + localX,
      stageY: stageOriginY + localY,
      z: z3,
      visible: z3 > 0.08,
    };
  };

  const handleZoomIn = () => {
    cameraTargetRef.current = null;
    const next = Math.min(MAX_ZOOM, +(zoomRef.current + 0.3).toFixed(2));
    zoomRef.current = next;
    setZoom(next);

    if (level === 'world' && next >= 1.25) {
      const bestCont = GEO_CONTINENTS.map((c) => ({ c, p: projectPoint(c.lat, c.lon) }))
        .filter((x) => x.p.visible)
        .sort((a, b) => b.p.z - a.p.z)[0]?.c;
      if (bestCont) goContinent(bestCont);
    } else if (level === 'continent' && next >= 1.55) {
      const bestCountry = GEO_COUNTRIES.filter(
        (c) => !selectedContinent || c.continentId === selectedContinent.id,
      )[0];
      if (bestCountry) goCountry(bestCountry);
    } else if (level === 'country' && next >= 1.9) {
      const bestCity = GEO_CITIES.filter(
        (c) => !selectedCountry || c.countryId === selectedCountry.id,
      )[0];
      if (bestCity) goCity(bestCity);
    }
  };

  const handleZoomOut = () => {
    cameraTargetRef.current = null;
    const next = Math.max(MIN_ZOOM, +(zoomRef.current - 0.3).toFixed(2));
    zoomRef.current = next;
    setZoom(next);

    if (level === 'city' && next < 1.8) {
      if (selectedCountry) goCountry(selectedCountry);
      else goWorld();
    } else if (level === 'country' && next < 1.4) {
      if (selectedContinent) goContinent(selectedContinent);
      else goWorld();
    } else if (level === 'continent' && next <= 1.1) {
      goWorld();
    }
  };

  // Floating Event Cards projected directly over the 3D globe based on current level
  const floatingCards = useMemo<FloatingGlobeCardItem[]>(() => {
    if (level === 'world') {
      return GEO_CITIES.map((c) => ({ c, p: projectPoint(c.lat, c.lon) }))
        .filter(({ p }) => p.visible && p.z > 0.25)
        .sort((a, b) => b.p.z - a.p.z)
        .slice(0, 2)
        .map(({ c, p }) => ({
          id: `fw-${c.id}`,
          title: c.events[0]?.title ?? c.name,
          subtitle: c.events[0]?.date ?? `${c.events.length} events`,
          location: c.name,
          image: c.banner,
          x: p.stageX,
          y: p.stageY,
          onPress: () => goCity(c),
        }));
    }

    if (level === 'continent' && selectedContinent) {
      return GEO_CITIES.filter((c) => c.continentId === selectedContinent.id)
        .map((c) => ({ c, p: projectPoint(c.lat, c.lon) }))
        .filter(({ p }) => p.visible)
        .slice(0, 3)
        .map(({ c, p }) => ({
          id: `fcont-${c.id}`,
          title: c.events[0]?.title ?? c.name,
          subtitle: `${c.events.length} events`,
          location: c.name,
          image: c.banner,
          x: p.stageX,
          y: p.stageY,
          onPress: () => goCity(c),
        }));
    }

    if (level === 'country' && selectedCountry) {
      return GEO_CITIES.filter((c) => c.countryId === selectedCountry.id)
        .map((c) => ({ c, p: projectPoint(c.lat, c.lon) }))
        .filter(({ p }) => p.visible)
        .slice(0, 3)
        .map(({ c, p }) => ({
          id: `fcty-${c.id}`,
          title: `${c.name} · ${c.events.length} Events`,
          subtitle: c.events[0]?.category ?? 'Explore',
          location: selectedCountry.name,
          image: c.banner,
          x: p.stageX,
          y: p.stageY,
          onPress: () => goCity(c),
        }));
    }

    if (level === 'city' && selectedCity) {
      return selectedCity.events.slice(0, 3).map((ev) => {
        const pt = projectPoint(selectedCity.lat + ev.latOffset * 18, selectedCity.lon + ev.lonOffset * 18);
        return {
          id: `fev-${ev.id}`,
          title: ev.title,
          subtitle: ev.date,
          location: `${ev.area}, ${selectedCity.name}`,
          image: ev.image,
          x: pt.stageX,
          y: pt.stageY,
          bookableEventId: ev.eventId,
          booked: !!bookedIds[ev.eventId],
          onPress: () => setHighlightedEventId(ev.id),
          onBook: () => bookEvent(ev.eventId),
        };
      });
    }

    return [];
  }, [level, selectedContinent, selectedCountry, selectedCity, rotLon, rotLat, zoom, bookedIds]);

  // Keep current INFLIQ colors
  const bg = theme.isDark ? theme.colors.surfaceDefault : '#FFFFFF';
  const cardBg = theme.isDark ? theme.colors.surfaceCard : '#FFFFFF';
  const textPrimary = theme.isDark ? theme.colors.textPrimary : '#101828';
  const textSecondary = theme.isDark ? theme.colors.textSecondary : '#667085';
  const borderCol = theme.isDark ? theme.colors.borderDefault : '#EAECF0';
  const subBg = theme.isDark ? '#161B2E' : '#F4F4F6';

  const quickCities = useMemo(() => {
    if (selectedCountry) {
      return GEO_CITIES.filter((c) => c.countryId === selectedCountry.id);
    }
    if (selectedContinent) {
      return GEO_CITIES.filter((c) => c.continentId === selectedContinent.id);
    }
    const worldIds = ['newyork', 'london', 'tokyo', 'singapore', 'paris', 'hyderabad', 'saopaulo', 'capetown', 'sydney'];
    return worldIds
      .map((id) => GEO_CITIES.find((c) => c.id === id))
      .filter((c): c is GeoCity => !!c);
  }, [selectedContinent, selectedCountry]);

  const visibleCities = useMemo(() => {
    if (level === 'world') return GEO_CITIES.filter((_, i) => i % 2 === 0);
    if (level === 'continent' && selectedContinent) {
      return GEO_CITIES.filter((c) => c.continentId === selectedContinent.id);
    }
    if (level === 'country' && selectedCountry) {
      return GEO_CITIES.filter((c) => c.countryId === selectedCountry.id);
    }
    return selectedCity ? [selectedCity] : [];
  }, [level, selectedContinent, selectedCountry, selectedCity]);

  const renderBody = (isFS: boolean) => (
    <View style={[styles.root, { backgroundColor: bg, paddingTop: isFS ? insets.top + fx(10) : fx(198) }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingBottom: (isFS ? insets.bottom : bottomOffset) + fx(28),
        }}
      >
        {/* Heading */}
        <View style={styles.headingRow}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.headingTitle, { color: textPrimary }]}>
              Discover Events{'\n'}Around the <Text style={{ color: '#5F03FF' }}>World</Text>
            </Text>
            <Text style={[styles.headingSub, { color: textSecondary }]}>
              World → Continent → Country → City → Book Event
            </Text>
          </View>
          {isFS ? (
            <Pressable onPress={() => setFullScreen(false)} style={[styles.fsCloseBtn, { backgroundColor: subBg }]}>
              <Minimize2 size={18} color={textPrimary} />
            </Pressable>
          ) : (
            <Pressable onPress={() => setFullScreen(true)} style={styles.globalPlusPill}>
              <Globe size={14} color="#FFFFFF" />
              <Text style={styles.globalPlusText}>Full Globe</Text>
            </Pressable>
          )}
        </View>

        {/* Location Search */}
        <View style={[styles.searchBar, { backgroundColor: subBg }]}>
          <Search size={15} color={textSecondary} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search Asia, India, Hyderabad, New York..."
            placeholderTextColor={textSecondary}
            style={[styles.searchInput, { color: textPrimary }]}
          />
        </View>

        {searchResults.length > 0 && (
          <View style={[styles.searchDropdown, { backgroundColor: cardBg, borderColor: borderCol }]}>
            {searchResults.map((r) => (
              <Pressable key={r.id} onPress={r.onPress} style={[styles.searchRow, { borderColor: borderCol }]}>
                <MapPin size={14} color="#5F03FF" />
                <Text style={[styles.searchLabel, { color: textPrimary }]}>{r.label}</Text>
                <Text style={[styles.searchSub, { color: textSecondary }]}>{r.sub}</Text>
              </Pressable>
            ))}
          </View>
        )}

        {/* Breadcrumb Navigation: World > Asia > India > Hyderabad */}
        <GeographicBreadcrumb crumbs={breadcrumbs} />

        {/* Interactive 3D Physical Rotating Globe + Floating Event Cards ABOVE Globe */}
        <View style={[styles.globeStage, { height: STAGE_HEIGHT }]}>
          <View
            pointerEvents="none"
            style={[
              styles.orbitalRing,
              {
                width: renderedGlobeSize + fx(44),
                height: renderedGlobeSize * 0.34,
                borderRadius: (renderedGlobeSize + fx(44)) / 2,
              },
            ]}
          />

          <GestureDetector gesture={composedGesture}>
            <View
              style={[
                styles.globeSphere,
                {
                  width: renderedGlobeSize,
                  height: renderedGlobeSize,
                  borderRadius: radius,
                },
              ]}
            >
              <Rotating3DGlobeCanvas
                size={renderedGlobeSize}
                rotLon={rotLon}
                rotLat={rotLat}
                highlightedBoundary={selectedCountry?.boundary}
                continentBoundaries={
                  level === 'continent' && selectedContinent
                    ? GEO_COUNTRIES.filter((c) => c.continentId === selectedContinent.id).map(
                        (c) => c.boundary,
                      )
                    : undefined
                }
              />

              {/* Level 1: Continent Pills */}
              {level === 'world' &&
                GEO_CONTINENTS.map((cont) => {
                  const pt = projectPoint(cont.lat, cont.lon);
                  if (!pt.visible) return null;
                  return (
                    <Pressable
                      key={cont.id}
                      onPress={() => goContinent(cont)}
                      style={[
                        styles.contChip,
                        { left: pt.x - fx(34), top: pt.y - fx(12), opacity: Math.min(1, 0.4 + pt.z * 0.7) },
                      ]}
                    >
                      <Text style={styles.contChipText}>{cont.name}</Text>
                    </Pressable>
                  );
                })}

              {/* Level 2 (Continent): Country Pins */}
              {level === 'continent' &&
                GEO_COUNTRIES.filter((c) => !selectedContinent || c.continentId === selectedContinent.id).map((cty) => {
                  const pt = projectPoint(cty.lat, cty.lon);
                  if (!pt.visible) return null;
                  return (
                    <Pressable
                      key={cty.id}
                      onPress={() => goCountry(cty)}
                      style={[styles.markerWrap, { left: pt.x - fx(16), top: pt.y - fx(16) }]}
                    >
                      <View style={styles.markerPin}>
                        <MapPin size={14} color="#FFFFFF" fill="#FFFFFF" />
                      </View>
                      <View style={styles.markerLabel}>
                        <Text style={styles.markerLabelText}>{cty.name}</Text>
                      </View>
                    </Pressable>
                  );
                })}

              {/* Level 2/3: City Pins with event counts */}
              {visibleCities.map((city) => {
                const pt = projectPoint(city.lat, city.lon);
                if (!pt.visible) return null;
                const isSelected = selectedCity?.id === city.id;
                return (
                  <Pressable
                    key={city.id}
                    onPress={() => goCity(city)}
                    style={[
                      styles.markerWrap,
                      {
                        left: pt.x - fx(15),
                        top: pt.y - fx(15),
                        opacity: Math.min(1, 0.45 + pt.z * 0.65),
                      },
                    ]}
                  >
                    <View style={[styles.markerPin, isSelected && styles.markerPinActive]}>
                      <Text style={styles.pinCount}>{city.events.length}</Text>
                    </View>
                    <View style={styles.markerLabel}>
                      <Text style={styles.markerLabelText}>{city.name}</Text>
                    </View>
                  </Pressable>
                );
              })}

              {/* Level 3 (City): Landmarks & Event Markers */}
              {level === 'city' && selectedCity && (
                <>
                  {selectedCity.landmarks.map((lm) => (
                    <View
                      key={lm.name}
                      pointerEvents="none"
                      style={[styles.landmarkPill, { left: radius + fx(lm.dx), top: radius + fx(lm.dy) }]}
                    >
                      <Text style={styles.landmarkText}>{lm.name}</Text>
                    </View>
                  ))}
                  {selectedCity.events.map((ev) => {
                    const pt = projectPoint(selectedCity.lat + ev.latOffset * 18, selectedCity.lon + ev.lonOffset * 18);
                    const active = highlightedEventId === ev.id;
                    return (
                      <Pressable
                        key={ev.id}
                        onPress={() => setHighlightedEventId(ev.id)}
                        style={[
                          styles.eventDotPin,
                          { left: pt.x - fx(10), top: pt.y - fx(10) },
                          active && { backgroundColor: '#FF03B3', transform: [{ scale: 1.25 }] },
                        ]}
                      >
                        <MapPin size={11} color="#FFFFFF" fill="#FFFFFF" />
                      </Pressable>
                    );
                  })}
                </>
              )}
            </View>
          </GestureDetector>

          {/* Floating Event Cards projected directly ABOVE the 3D globe */}
          <FloatingEventCards
            items={floatingCards}
            containerWidth={screenWidth}
            containerHeight={STAGE_HEIGHT}
          />

          {/* Zoom & Pause/Resume Controls */}
          <View style={styles.zoomControls}>
            <Pressable
              accessibilityLabel={paused ? 'Resume rotation' : 'Pause rotation'}
              onPress={() => setPaused((p) => !p)}
              style={[styles.ctrlBtn, { backgroundColor: cardBg, borderColor: borderCol }]}
            >
              {paused ? <Play size={15} color="#5F03FF" fill="#5F03FF" /> : <Pause size={15} color="#5F03FF" />}
            </Pressable>
            {!isFS && (
              <Pressable
                accessibilityLabel="Full screen globe"
                onPress={() => setFullScreen(true)}
                style={[styles.ctrlBtn, { backgroundColor: cardBg, borderColor: borderCol }]}
              >
                <Maximize2 size={15} color={textPrimary} />
              </Pressable>
            )}
            <View style={[styles.zoomBox, { backgroundColor: cardBg, borderColor: borderCol }]}>
              <Pressable accessibilityLabel="Zoom in" onPress={handleZoomIn} style={styles.zoomBtn}>
                <Plus size={18} color={textPrimary} />
              </Pressable>
              <View style={[styles.zoomDivider, { backgroundColor: borderCol }]} />
              <Pressable accessibilityLabel="Zoom out" onPress={handleZoomOut} style={styles.zoomBtn}>
                <Minus size={18} color={textPrimary} />
              </Pressable>
            </View>
          </View>
        </View>

        {/* Quick Country/City Discovery Chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: fx(16), gap: fx(10), marginTop: fx(10) }}
        >
          {quickCities.map((city) => {
            const on = selectedCity?.id === city.id;
            return (
              <TouchableOpacity
                key={city.id}
                onPress={() => goCity(city)}
                style={[
                  styles.quickCityCard,
                  { backgroundColor: on ? '#5F03FF' : cardBg, borderColor: on ? '#5F03FF' : borderCol },
                ]}
              >
                <Image source={city.banner} style={styles.quickCityThumb} contentFit="cover" />
                <View>
                  <Text style={[styles.quickCityName, { color: on ? '#FFFFFF' : textPrimary }]}>{city.name}</Text>
                  <Text style={[styles.quickCityCount, { color: on ? 'rgba(255,255,255,0.85)' : '#5F03FF' }]}>
                    {city.events.length} events
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Level 4: Selected City Event Cards Bottom Sheet */}
        {selectedCity && (
          <CityEventBottomSheet
            city={selectedCity}
            highlightedEventId={highlightedEventId}
            onClose={() => {
              if (selectedCountry) goCountry(selectedCountry);
              else goWorld();
            }}
          />
        )}

        {/* Previous Events Section */}
        <View style={styles.prevSection}>
          <Text style={[styles.prevHeading, { color: textPrimary }]}>Previous Events</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: fx(16), gap: fx(12) }}
          >
            {PREVIOUS_EVENTS.map((pe) => (
              <View key={pe.id} style={[styles.prevCard, { backgroundColor: cardBg, borderColor: borderCol }]}>
                <Image source={pe.image} style={styles.prevThumb} contentFit="cover" />
                <View style={{ padding: fx(10) }}>
                  <Text style={[styles.prevTitle, { color: textPrimary }]} numberOfLines={1}>
                    {pe.title}
                  </Text>
                  <Text style={[styles.prevMeta, { color: textSecondary }]} numberOfLines={1}>
                    {pe.location}
                  </Text>
                  <Text style={styles.prevDate}>{pe.date}</Text>
                </View>
              </View>
            ))}
          </ScrollView>
        </View>
      </ScrollView>
    </View>
  );

  return (
    <>
      {renderBody(false)}
      <Modal
        visible={fullScreen}
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setFullScreen(false)}
      >
        <StatusBar barStyle={theme.isDark ? 'light-content' : 'dark-content'} />
        <GestureHandlerRootView style={{ flex: 1 }}>
          {renderBody(true)}
        </GestureHandlerRootView>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  headingRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: fx(18),
    gap: fx(10),
  },
  headingTitle: { fontFamily: infliqFonts.bold, fontSize: fx(20), lineHeight: fx(25) },
  headingSub: { fontFamily: infliqFonts.regular, fontSize: fx(12), marginTop: fx(3) },
  globalPlusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: fx(5),
    backgroundColor: '#5F03FF',
    paddingHorizontal: fx(12),
    paddingVertical: fx(8),
    borderRadius: fx(20),
    elevation: 4,
  },
  globalPlusText: { fontFamily: infliqFonts.semiBold, fontSize: fx(12), color: '#FFFFFF' },
  fsCloseBtn: { width: fx(38), height: fx(38), borderRadius: fx(19), alignItems: 'center', justifyContent: 'center' },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: fx(8),
    marginHorizontal: fx(16),
    marginTop: fx(10),
    paddingHorizontal: fx(12),
    height: fx(40),
    borderRadius: fx(20),
  },
  searchInput: { flex: 1, fontFamily: infliqFonts.regular, fontSize: fx(13), paddingVertical: 0 },
  searchDropdown: {
    marginHorizontal: fx(16),
    marginTop: fx(4),
    borderRadius: fx(14),
    borderWidth: 1,
    overflow: 'hidden',
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: fx(8),
    paddingHorizontal: fx(12),
    paddingVertical: fx(9),
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  searchLabel: { fontFamily: infliqFonts.semiBold, fontSize: fx(13), flex: 1 },
  searchSub: { fontFamily: infliqFonts.regular, fontSize: fx(11.5) },
  globeStage: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: fx(8),
    overflow: 'hidden',
  },
  orbitalRing: {
    position: 'absolute',
    borderWidth: 1.5,
    borderColor: 'rgba(95, 3, 255, 0.25)',
    transform: [{ rotate: '-14deg' }],
  },
  globeSphere: {
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0B2545',
    shadowColor: '#5F03FF',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.22,
    shadowRadius: 18,
    elevation: 8,
  },
  contChip: {
    position: 'absolute',
    backgroundColor: 'rgba(95, 3, 255, 0.88)',
    paddingHorizontal: fx(9),
    paddingVertical: fx(4),
    borderRadius: fx(12),
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.6)',
    zIndex: 18,
    elevation: 16,
  },
  contChipText: { fontFamily: infliqFonts.bold, fontSize: fx(10.5), color: '#FFFFFF' },
  markerWrap: { position: 'absolute', alignItems: 'center', zIndex: 18, elevation: 16 },
  markerPin: {
    width: fx(26),
    height: fx(26),
    borderRadius: fx(13),
    backgroundColor: '#5F03FF',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 5,
  },
  markerPinActive: { backgroundColor: '#FF03B3' },
  pinCount: { fontFamily: infliqFonts.bold, fontSize: fx(10.5), color: '#FFFFFF' },
  markerLabel: {
    marginTop: fx(2),
    backgroundColor: 'rgba(16,24,40,0.85)',
    paddingHorizontal: fx(7),
    paddingVertical: fx(2),
    borderRadius: fx(8),
  },
  markerLabelText: { fontFamily: infliqFonts.semiBold, fontSize: fx(10), color: '#FFFFFF' },
  landmarkPill: {
    position: 'absolute',
    backgroundColor: 'rgba(255,255,255,0.85)',
    paddingHorizontal: fx(6),
    paddingVertical: fx(2),
    borderRadius: fx(6),
  },
  landmarkText: { fontFamily: infliqFonts.medium, fontSize: fx(9.5), color: '#101828' },
  eventDotPin: {
    position: 'absolute',
    width: fx(20),
    height: fx(20),
    borderRadius: fx(10),
    backgroundColor: '#5F03FF',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomControls: {
    position: 'absolute',
    right: fx(14),
    bottom: fx(10),
    zIndex: 30,
    elevation: 24,
    gap: fx(8),
    alignItems: 'center',
  },
  ctrlBtn: {
    width: fx(38),
    height: fx(38),
    borderRadius: fx(19),
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
  },
  zoomBox: {
    width: fx(38),
    borderRadius: fx(19),
    borderWidth: 1,
    overflow: 'hidden',
    elevation: 4,
  },
  zoomBtn: { width: fx(38), height: fx(36), alignItems: 'center', justifyContent: 'center' },
  zoomDivider: { height: 1, width: '100%' },
  quickCityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: fx(8),
    padding: fx(8),
    paddingRight: fx(12),
    borderRadius: fx(14),
    borderWidth: 1,
  },
  quickCityThumb: { width: fx(36), height: fx(36), borderRadius: fx(10) },
  quickCityName: { fontFamily: infliqFonts.bold, fontSize: fx(12.5) },
  quickCityCount: { fontFamily: infliqFonts.semiBold, fontSize: fx(11) },
  prevSection: { marginTop: fx(18) },
  prevHeading: { fontFamily: infliqFonts.bold, fontSize: fx(16), paddingHorizontal: fx(16), marginBottom: fx(10) },
  prevCard: { width: fx(165), borderRadius: fx(16), borderWidth: 1, overflow: 'hidden' },
  prevThumb: { width: '100%', height: fx(92) },
  prevTitle: { fontFamily: infliqFonts.bold, fontSize: fx(13) },
  prevMeta: { fontFamily: infliqFonts.regular, fontSize: fx(11), marginTop: fx(2) },
  prevDate: { fontFamily: infliqFonts.semiBold, fontSize: fx(11), color: '#5F03FF', marginTop: fx(4) },
});
