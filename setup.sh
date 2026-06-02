#!/bin/bash
set -e

echo "🔧 Kite Setup for macOS"
echo "======================"

ARCH=$(uname -m)
if [ "$ARCH" != "arm64" ]; then
    echo "⚠️  Warning: This build is optimized for Apple Silicon (arm64). Current: $ARCH"
fi

echo "📦 Installing dependencies..."
npm install

echo ""
echo "✅ Setup complete!"
echo ""
echo "Run development:"
echo "  npm start"
echo ""
echo "Build for production:"
echo "  npm run build"
echo ""
