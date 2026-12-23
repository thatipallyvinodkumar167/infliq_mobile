const { getDefaultConfig } = require('@expo/metro-config');
const path = require('path');

const config = getDefaultConfig(__dirname);

// Add resolver configuration to handle module resolution issues
config.resolver = {
  ...config.resolver,
  sourceExts: [...config.resolver.sourceExts, 'mjs', 'cjs', 'json'],
  // Remove json from assets so it can be imported; add svg so Figma SVG icons load as image files (expo-image renders them)
  assetExts: [...config.resolver.assetExts.filter((ext) => ext !== 'json' && ext !== 'svg'), 'svg'],
  resolverMainFields: ['react-native', 'browser', 'main'],
};

// Add transformer configuration
config.transformer = {
  ...config.transformer,
  getTransformOptions: async () => ({
    transform: {
      experimentalImportSupport: false,
      inlineRequires: true,
    },
  }),
};

module.exports = config; 