const https = require('https');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execSync } = require('child_process');

const electronDir = path.join(__dirname, '..', 'node_modules', 'electron');
const distDir = path.join(electronDir, 'dist');

function checkElectron() {
    const platform = os.platform();
    let binaryPath;
    if (platform === 'darwin') {
        binaryPath = path.join(distDir, 'Electron.app', 'Contents', 'MacOS', 'Electron');
    } else if (platform === 'win32') {
        binaryPath = path.join(distDir, 'electron.exe');
    } else {
        binaryPath = path.join(distDir, 'electron');
    }
    return fs.existsSync(binaryPath);
}

async function downloadElectron() {
    console.log('🔧 Electron binary not found, downloading...');

    const version = '30.0.0';
    const platform = os.platform();
    const arch = os.arch();

    let platformName;
    if (platform === 'darwin' && arch === 'arm64') {
        platformName = 'darwin-arm64';
    } else if (platform === 'darwin') {
        platformName = 'darwin-x64';
    } else if (platform === 'win32') {
        platformName = 'win32-x64';
    } else {
        platformName = 'linux-x64';
    }

    const url = `https://github.com/electron/electron/releases/download/v${version}/electron-v${version}-${platformName}.zip`;
    const zipPath = path.join(electronDir, 'electron.zip');

    console.log(`   Downloading from: ${url}`);

    return new Promise((resolve, reject) => {
        const file = fs.createWriteStream(zipPath);
        https.get(url, { headers: { 'User-Agent': 'kite-ssh-client' } }, (response) => {
            if (response.statusCode === 302 || response.statusCode === 301) {
                https.get(response.headers.location, (res) => {
                    res.pipe(file);
                    file.on('finish', () => {
                        file.close();
                        console.log('   Download complete, extracting...');
                        try {
                            execSync(`unzip -o "${zipPath}" -d "${distDir}"`, { stdio: 'inherit' });
                            fs.unlinkSync(zipPath);
                            console.log('✅ Electron binary installed!');
                            resolve();
                        } catch (e) {
                            reject(e);
                        }
                    });
                }).on('error', reject);
            } else {
                response.pipe(file);
                file.on('finish', () => {
                    file.close();
                    console.log('   Download complete, extracting...');
                    try {
                        execSync(`unzip -o "${zipPath}" -d "${distDir}"`, { stdio: 'inherit' });
                        fs.unlinkSync(zipPath);
                        console.log('✅ Electron binary installed!');
                        resolve();
                    } catch (e) {
                        reject(e);
                    }
                });
            }
        }).on('error', reject);
    });
}

(async () => {
    if (!checkElectron()) {
        try {
            await downloadElectron();
        } catch (e) {
            console.error('❌ Failed to download Electron:', e.message);
            console.log('   Please try: npm install electron@30.0.0 --save-dev');
            process.exit(1);
        }
    } else {
        console.log('✅ Electron binary found');
    }
})();
