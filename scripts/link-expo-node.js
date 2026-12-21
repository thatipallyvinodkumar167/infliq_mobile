const fs = require('fs');
const path = require('path');

const launcher = path.join(__dirname, 'expo-node.cjs');
const stub = `#!/usr/bin/env node\nrequire(${JSON.stringify(launcher)});\n`;
const cli = path.join(__dirname, '../node_modules/expo/bin/cli');
if (!fs.existsSync(path.dirname(cli))) process.exit(0);
fs.writeFileSync(cli, stub);
fs.chmodSync(cli, 0o755);
const bin = path.join(__dirname, '../node_modules/.bin/expo');
try {
  if (fs.lstatSync(bin).isSymbolicLink()) {
    // The symlink already points at the package bin that was just rewritten.
  } else {
    fs.writeFileSync(bin, stub);
    fs.chmodSync(bin, 0o755);
  }
} catch {
  // Expo is not installed yet.
}
