#!/usr/bin/env python3
"""
Скрипт генерации .icns для macOS из SVG
Требует: cairosvg, Pillow
pip install cairosvg Pillow
"""
import os
import subprocess
import tempfile
from pathlib import Path

try:
    import cairosvg
    from PIL import Image
except ImportError:
    print("❌ Установите зависимости: pip install cairosvg Pillow")
    exit(1)

BASE_DIR = Path(__file__).parent.parent
SVG_PATH = BASE_DIR / "assets/icons/icon.svg"
ICONSET_DIR = BASE_DIR / "build/icon.iconset"
ICNS_PATH = BASE_DIR / "assets/icons/icon.icns"

# Создаём iconset
ICONSET_DIR.mkdir(parents=True, exist_ok=True)

# Размеры для macOS iconset
SIZES = [
    (16, False), (16, True),   # 16x16, 16x16@2x
    (32, False), (32, True),   # 32x32, 32x32@2x
    (64, False), (64, True),   # 64x64 (128@2x)
    (128, False), (128, True), # 128x128, 128x128@2x
    (256, False), (256, True), # 256x256, 256x256@2x
    (512, False), (512, True), # 512x512, 512x512@2x
    (1024, False),             # 1024x1024
]

print("🎨 Генерация PNG из SVG...")

for size, is_retina in SIZES:
    actual_size = size * 2 if is_retina else size

    # Генерация PNG через cairosvg
    png_buffer = cairosvg.svg2png(url=str(SVG_PATH), output_width=actual_size, output_height=actual_size)

    # Конвертация в PNG с PIL
    img = Image.open(io.BytesIO(png_buffer))

    if is_retina:
        filename = f"icon_{size}x{size}@2x.png"
    else:
        filename = f"icon_{size}x{size}.png"

    img.save(ICONSET_DIR / filename)
    print(f"  ✅ {filename} ({actual_size}x{actual_size})")

print("📦 Создание icon.icns...")
result = subprocess.run(
    ["iconutil", "-c", "icns", str(ICONSET_DIR), "-o", str(ICNS_PATH)],
    capture_output=True,
    text=True
)

if result.returncode == 0:
    print(f"✅ icon.icns создан: {ICNS_PATH}")
    # Очистка
    import shutil
    shutil.rmtree(ICONSET_DIR)
else:
    print(f"❌ Ошибка: {result.stderr}")
    exit(1)
