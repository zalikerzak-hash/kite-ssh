#!/bin/bash
set -e

# Скрипт создания .icns из SVG для macOS
# Требует: ImageMagick, iconutil (встроен в macOS)

ICONSET_DIR="build/icon.iconset"
SVG_SOURCE="assets/icons/icon.svg"

mkdir -p "$ICONSET_DIR"

# Генерация PNG разных размеров из SVG
# Требует ImageMagick с поддержкой SVG (или rsvg-convert)

SIZES=(16 32 64 128 256 512 1024)

for size in "${SIZES[@]}"; do
    # @1x
    convert -background none -resize ${size}x${size} "$SVG_SOURCE" "${ICONSET_DIR}/icon_${size}x${size}.png"

    # @2x (retina)
    if [ $size -lt 512 ]; then
        double=$((size * 2))
        convert -background none -resize ${double}x${double} "$SVG_SOURCE" "${ICONSET_DIR}/icon_${size}x${size}@2x.png"
    fi
done

# Создание .icns
iconutil -c icns "$ICONSET_DIR" -o "assets/icons/icon.icns"

# Удаление временной директории
rm -rf "$ICONSET_DIR"

echo "✅ icon.icns создан в assets/icons/"
