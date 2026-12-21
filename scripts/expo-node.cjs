const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const node22 = path.join(process.env.HOME || '', '.nvm/versions/node/v22.23.4/bin/node');
const [major, minor] = process.versions.node.split('.').map(Number);
const tooOld = major < 22 || (major === 22 && minor < 13);

if (tooOld && fs.existsSync(node22) && path.resolve(process.execPath) !== path.resolve(node22)) {
  const result = spawnSync(node22, process.argv.slice(1), { stdio: 'inherit' });
  process.exit(result.status == null ? 1 : result.status);
}

const args = process.argv.slice(2);
if (args[0] === 'start') {
  if (!args.includes('--go') && !args.includes('--dev-client')) {
    process.argv.push('--go');
  }
  // Offline still uses the LAN address and skips the Expo account check that
  // blocks Expo Go when the phone is not signed in as the project owner.
  const hostChosen = args.some((arg) =>
    arg === '--offline' || arg === '--lan' || arg === '--localhost' || arg === '--tunnel' || arg === '--host' || arg.startsWith('--host=')
  );
  if (!hostChosen) {
    process.argv.push('--offline');
  }
}

require('@expo/cli');
