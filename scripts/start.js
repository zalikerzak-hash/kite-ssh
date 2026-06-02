const { execSync } = require('child_process');
const path = require('path');
const fs = require('fs');

const electronDir = path.join(__dirname, '..', 'node_modules', 'electron');
const distDir = path.join(electronDir, 'dist');
const electronBinary = path.join(distDir, 'Electron.app', 'Contents', 'MacOS', 'Electron');

if (!fs.existsSync(electronBinary)) {
    console.error('❌ Electron binary not found. Run: npm install');
    process.exit(1);
}

const appDir = path.join(__dirname, '..');
console.log('🚀 Starting Kite...');

try {
    execSync(`"${electronBinary}" "${appDir}"`, { stdio: 'inherit' });
} catch (e) {
    process.exit(e.status || 1);
}
