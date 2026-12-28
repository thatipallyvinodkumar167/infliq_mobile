import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, Path, RadialGradient, Stop } from 'react-native-svg';

/**
 * Simplified continent polygons in [lat, lon] degrees for smooth 60fps 3D orthographic projection.
 * Every continent rotates continuously 360° in sync with the city event markers.
 */
const CONTINENTS: { name: string; color: string; coords: [number, number][] }[] = [
  // North America
  {
    name: 'NA',
    color: '#3D9970',
    coords: [
      [70, -162], [71, -135], [68, -105], [62, -82], [53, -58], [45, -64],
      [40, -73], [32, -80], [25, -81], [29, -90], [26, -97], [19, -96],
      [16, -88], [10, -84], [15, -93], [22, -106], [31, -115], [38, -123],
      [49, -126], [58, -137], [61, -152], [65, -166],
    ],
  },
  // Greenland
  {
    name: 'GL',
    color: '#DCEEF8',
    coords: [[82, -32], [78, -18], [68, -28], [60, -44], [68, -54], [78, -68], [82, -50]],
  },
  // South America
  {
    name: 'SA',
    color: '#2E8B57',
    coords: [
      [11, -74], [9, -62], [4, -51], [-5, -35], [-15, -39], [-24, -46],
      [-35, -56], [-46, -66], [-54, -68], [-51, -75], [-38, -73], [-22, -70],
      [-10, -78], [-2, -80], [6, -77],
    ],
  },
  // Europe
  {
    name: 'EU',
    color: '#48A868',
    coords: [
      [36, -9], [43, -9], [48, -4], [52, 4], [57, 9], [64, 11], [70, 22],
      [68, 42], [58, 52], [48, 42], [44, 28], [39, 23], [38, 15], [43, 6],
      [38, 0],
    ],
  },
  // Africa
  {
    name: 'AF',
    color: '#C8A96A',
    coords: [
      [36, -6], [37, 10], [32, 24], [31, 33], [22, 37], [12, 44], [11, 51],
      [2, 45], [-10, 40], [-25, 34], [-34, 24], [-33, 18], [-20, 13],
      [-6, 12], [4, 9], [5, -8], [14, -17], [24, -16],
    ],
  },
  // Asia + India + SE Asia
  {
    name: 'AS',
    color: '#3F9B6D',
    coords: [
      [42, 36], [37, 36], [30, 48], [24, 58], [25, 67], [20, 72], [8, 77],
      [16, 82], [22, 90], [16, 97], [4, 103], [12, 109], [22, 114], [31, 122],
      [39, 122], [43, 135], [53, 141], [62, 162], [68, 175], [72, 135],
      [73, 95], [69, 62], [58, 52], [48, 42],
    ],
  },
  // Japan
  {
    name: 'JP',
    color: '#52B788',
    coords: [[44, 144], [40, 142], [35, 139], [32, 131], [35, 132], [40, 140]],
  },
  // Australia
  {
    name: 'AU',
    color: '#D49A5A',
    coords: [
      [-12, 131], [-14, 143], [-24, 152], [-37, 149], [-36, 138], [-34, 120],
      [-23, 114], [-15, 125],
    ],
  },
  // Antarctica
  {
    name: 'AN',
    color: '#E6F2FA',
    coords: [
      [-70, -60], [-72, -10], [-71, 40], [-70, 100], [-73, 160], [-76, -150], [-75, -100],
    ],
  },
];

interface Props {
  size: number;
  rotLon: number;
  rotLat: number;
  highlightedBoundary?: [number, number][];
  continentBoundaries?: [number, number][][];
}

export function Rotating3DGlobeCanvas({ size, rotLon, rotLat, highlightedBoundary, continentBoundaries }: Props) {
  const cx = size / 2;
  const cy = size / 2;
  const r = size / 2 - 2;

  const continentPaths = useMemo(() => {
    const rad = Math.PI / 180;
    const rLat = rotLat * rad;

    const project = (lat: number, lon: number) => {
      const phi = lat * rad;
      const dLambda = (lon - rotLon) * rad;
      const x3 = Math.cos(phi) * Math.sin(dLambda);
      const y3 =
        Math.sin(phi) * Math.cos(rLat) - Math.cos(phi) * Math.cos(dLambda) * Math.sin(rLat);
      const z3 =
        Math.sin(phi) * Math.sin(rLat) + Math.cos(phi) * Math.cos(dLambda) * Math.cos(rLat);
      // Clamp back-hemisphere points onto the sphere limb so continents wrap smoothly around the edge
      if (z3 < 0) {
        const len = Math.hypot(x3, y3) || 1;
        return { x: cx + (x3 / len) * r, y: cy - (y3 / len) * r, z: z3 };
      }
      return { x: cx + x3 * r, y: cy - y3 * r, z: z3 };
    };

    const makePath = (coords: [number, number][]) => {
      const pts = coords.map(([la, lo]) => project(la, lo));
      const anyVisible = pts.some((p) => p.z > -0.15);
      if (!anyVisible) return null;
      return (
        pts
          .map((p, idx) => `${idx === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
          .join(' ') + ' Z'
      );
    };

    const continents = CONTINENTS.map((cont) => {
      const d = makePath(cont.coords);
      return d ? { name: cont.name, color: cont.color, d } : null;
    }).filter(Boolean) as { name: string; color: string; d: string }[];

    const highlightD = highlightedBoundary ? makePath(highlightedBoundary) : null;
    const continentBoundaryDs = (continentBoundaries ?? [])
      .map((b) => makePath(b))
      .filter(Boolean) as string[];
    return { continents, highlightD, continentBoundaryDs };
  }, [cx, cy, r, rotLat, rotLon, highlightedBoundary, continentBoundaries]);

  // Subtle rotating meridian ellipses
  const meridianWidth = Math.max(4, Math.abs(Math.sin((rotLon * Math.PI) / 180)) * r);
  const meridianWidth2 = Math.max(4, Math.abs(Math.cos((rotLon * Math.PI) / 180)) * r);

  return (
    <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]} pointerEvents="none">
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <Defs>
          <RadialGradient id="oceanGrad" cx="35%" cy="30%" r="72%">
            <Stop offset="0%" stopColor="#2B7DE9" />
            <Stop offset="55%" stopColor="#124E96" />
            <Stop offset="100%" stopColor="#08234D" />
          </RadialGradient>
          <RadialGradient id="atmosGrad" cx="32%" cy="28%" r="70%">
            <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.34" />
            <Stop offset="45%" stopColor="#5F03FF" stopOpacity="0.06" />
            <Stop offset="85%" stopColor="#040D24" stopOpacity="0.28" />
            <Stop offset="100%" stopColor="#020817" stopOpacity="0.52" />
          </RadialGradient>
          <ClipPath id="globeClip">
            <Circle cx={cx} cy={cy} r={r} />
          </ClipPath>
        </Defs>

        {/* 3D Ocean Sphere */}
        <Circle cx={cx} cy={cy} r={r} fill="url(#oceanGrad)" />

        {/* Clipped 360° Rotating Continents & Grid */}
        <G clipPath="url(#globeClip)">
          {/* Latitude lines */}
          <Ellipse cx={cx} cy={cy} rx={r} ry={r * 0.16} stroke="rgba(255,255,255,0.14)" strokeWidth={1} fill="none" />
          <Ellipse cx={cx} cy={cy - r * 0.42} rx={r * 0.9} ry={r * 0.12} stroke="rgba(255,255,255,0.1)" strokeWidth={1} fill="none" />
          <Ellipse cx={cx} cy={cy + r * 0.42} rx={r * 0.9} ry={r * 0.12} stroke="rgba(255,255,255,0.1)" strokeWidth={1} fill="none" />

          {/* Rotating Longitude Meridians */}
          <Ellipse cx={cx} cy={cy} rx={meridianWidth} ry={r} stroke="rgba(255,255,255,0.12)" strokeWidth={1} fill="none" />
          <Ellipse cx={cx} cy={cy} rx={meridianWidth2} ry={r} stroke="rgba(255,255,255,0.12)" strokeWidth={1} fill="none" />

          {/* Projected Physical Continents */}
          {continentPaths.continents.map((c) => (
            <Path
              key={c.name}
              d={c.d}
              fill={c.color}
              fillOpacity={0.94}
              stroke="rgba(255,255,255,0.32)"
              strokeWidth={1.1}
            />
          ))}

          {/* Continent Country Boundaries (when zoomed into a Continent) */}
          {continentPaths.continentBoundaryDs.map((d, idx) => (
            <Path
              key={`cb-${idx}`}
              d={d}
              fill="rgba(95, 3, 255, 0.18)"
              stroke="#5F03FF"
              strokeWidth={1.6}
            />
          ))}

          {/* Highlighted Country Boundary */}
          {continentPaths.highlightD && (
            <Path
              d={continentPaths.highlightD}
              fill="rgba(95, 3, 255, 0.28)"
              stroke="#FF03B3"
              strokeWidth={2.2}
            />
          )}

          {/* 3D Sunlight & Limb Shadow */}
          <Circle cx={cx} cy={cy} r={r} fill="url(#atmosGrad)" />
        </G>

        {/* Glowing Atmosphere Rim */}
        <Circle cx={cx} cy={cy} r={r} stroke="rgba(95,3,255,0.45)" strokeWidth={2.5} fill="none" />
      </Svg>
    </View>
  );
}
