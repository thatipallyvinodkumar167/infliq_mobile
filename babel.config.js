const path = require('path');

module.exports = (api) => {
  api.cache(true);
  return { presets: ['babel-preset-expo'], plugins: [[require('./i18n-plugin'), { runtime: path.join(__dirname, 'i18n/app') }]] };
};
