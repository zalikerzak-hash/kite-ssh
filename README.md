# Kite — SSH & SFTP Client for macOS

**Developer:** Markov Zhelyazko

Beautiful native-looking SSH terminal and SFTP client for macOS, built with Electron, Node-pty, and XTerm. Designed for Apple Silicon (M1/M2/M3/M4) with future Linux portability in mind.

## Features

- 🔐 **SSH Terminal** — Full terminal emulation via xterm.js with native node-pty
- 📁 **SFTP Browser** — Browse, upload, and download files
- 💾 **Connection Manager** — Save and organize all your servers
- 📤 **Export/Import** — Share connection configs across devices (.kite files)
- 🎨 **Native macOS Look** — Hidden title bar, vibrancy, dark theme
- 🍎 **Apple Silicon Only** — Optimized for ARM64, no Rosetta needed

## Project Structure

```
kite-ssh-client/
├── assets/
│   ├── icon.png              # App icon (1024x1024)
│   ├── icon.iconset/         # macOS iconset for .icns
│   └── AppIcon_1024.png      # High-res icon
├── build/
│   ├── entitlements.mac.plist   # Hardened Runtime entitlements
│   └── Info.plist            # Custom Info.plist
├── src/
│   ├── main.js               # Electron main process
│   ├── preload.js            # IPC bridge (secure context isolation)
│   └── renderer/
│       ├── index.html        # Main UI
│       ├── styles.css        # Dark native-like theme
│       └── app.js            # Frontend logic
└── package.json
```

## Prerequisites

- macOS 11+ (Big Sur or newer)
- Apple Silicon Mac (M1/M2/M3/M4)
- Node.js 18+ (install via [nodejs.org](https://nodejs.org) or `brew install node`)
- Xcode Command Line Tools: `xcode-select --install`

## Quick Start (Development)

```bash
# 1. Navigate to project
cd kite-ssh-client

# 2. Install dependencies
npm install

# 3. Run in development mode
npm start
```

## Building for Production

### Step 1: Convert iconset to .icns

```bash
cd assets
iconutil -c icns icon.iconset -o AppIcon.icns
cd ..
```

### Step 2: Build the app

```bash
# Build arm64-only .app bundle + DMG
npm run build
```

Output will be in `dist/`:
- `mac-arm64/Kite.app` — Unsigned .app bundle
- `Kite-1.0.0-arm64.dmg` — Disk image for distribution
- `Kite-1.0.0-arm64-mac.zip` — ZIP archive

### Step 3: Code Signing (Required for distribution)

You need an Apple Developer ID Application certificate:

```bash
# Sign the .app bundle
codesign --deep --force --verify --verbose   --options runtime   --entitlements build/entitlements.mac.plist   --sign "Developer ID Application: Your Name (TEAM_ID)"   dist/mac-arm64/Kite.app

# Verify signature
spctl -a -vvv dist/mac-arm64/Kite.app
```

### Step 4: Notarization (Required for Gatekeeper)

```bash
# Create DMG from signed app (if not already)
# Then submit for notarization
xcrun notarytool submit dist/Kite-1.0.0-arm64.dmg   --apple-id "your@email.com"   --team-id "YOUR_TEAM_ID"   --password "app-specific-password"   --wait

# Staple the ticket
xcrun stapler staple dist/Kite-1.0.0-arm64.dmg

# Verify
spctl -a -vvv --type install dist/Kite-1.0.0-arm64.dmg
```

## Making It a "Real" Mac App

To make Kite feel like a native Apple app:

1. **Sign & Notarize** — Follow steps above (mandatory for macOS 10.15+)
2. **Move to /Applications** — Drag `Kite.app` to Applications folder
3. **Optional: App Store** — For Mac App Store, use `mas` target instead of `dmg`:
   ```json
   "target": [{ "target": "mas", "arch": ["arm64"] }]
   ```
   Requires Mac App Store provisioning profile and different entitlements.
4. **Auto-Updates** — Add `electron-updater` for seamless updates
5. **Sparkle Framework** — Alternative native auto-updater for macOS

## Linux Port (Future)

The app is architected for easy Linux porting:

1. Change `titleBarStyle` in `main.js` to `default` or `hidden`
2. Update `package.json` build targets:
   ```json
   "linux": {
     "target": ["AppImage", "deb"],
     "category": "Network"
   }
   ```
3. Build: `npx electron-builder --linux`
4. Native modules (node-pty, ssh2) compile cleanly on Linux

## Security Notes

- Passwords are stored in `~/Library/Application Support/Kite/connections.json`
- For production, consider using macOS Keychain for credential storage
- SSH keys are read from disk at runtime, never stored in config
- Hardened Runtime entitlements allow JIT (required for Electron/V8) and network access

## Troubleshooting

### `npm start` fails with "Electron failed to install"

This happens when Electron binary doesn't download properly on Apple Silicon:

```bash
# Run the setup script
chmod +x setup.sh
./setup.sh

# Or manually:
rm -rf node_modules/electron
npm install electron@30.0.0 --save-exact
npm start
```

### `FitAddon is not a constructor`

The xterm addons are now loaded from local `node_modules` (not CDN). After `npm install`, they should be available. If the error persists, check DevTools console for the actual global name.

### Terminal shows no colors

The server must support 256 colors. Kite requests `xterm-256color` TERM. Check with:
```bash
echo $TERM  # should show xterm-256color
```

## Troubleshooting

| Issue | Solution |
|-------|----------|
| `node-pty` build fails | `npm run postinstall` or rebuild: `npm rebuild node-pty --arch=arm64` |
| App shows "damaged" | Sign with Developer ID + notarize |
| Terminal shows no prompt | Check SSH connection credentials |
| SFTP not working | Ensure SSH session is active first |

## License

MIT — Markov Zhelyazko
