# Maintainer: Telona Hyuga <your-email@example.com>
pkgname=hyuga-sound
pkgver=5.0.0
pkgrel=1
pkgdesc="Hyuga Sound - Guitar Toolkit (Electron)"
arch=('x86_64')
url="https://github.com/TelonaHyuga/Hyuga-Sound"
license=('GPL-3.0-or-later')
depends=(
  'gtk3'
  'nss'
  'libxss'
  'libasound'
  'libxtst'
  'libnotify'
)
makedepends=(
  'nodejs'
  'npm'
)
optdepends=(
  'ffmpeg: if the toolkit shells out to ffmpeg for audio processing'
)

# GitHub-архив распаковывается в Hyuga-Sound-$pkgver
_ghname="Hyuga-Sound"

source=("$pkgname-$pkgver.tar.gz::$url/archive/refs/tags/$pkgver.tar.gz")
sha256sums=('4835b073271c3cc7bc5bec0065f539812ec7cbe08da4ce44e858c4a99aef0afa')

options=(!strip !debug)   # Electron нельзя strip'ать

build() {
  cd "$_ghname-$pkgver"

  # Зависимости Node
  npm install --no-audit --no-fund

  # electron-builder --linux AppImage, без попытки публикации
  npm run build -- --publish never
}

package() {
  cd "$_ghname-$pkgver"

  # --- 1. Находим и распаковываем AppImage -----------------------------
  local appimage
  appimage=$(find dist -maxdepth 1 -name '*.AppImage' -print -quit)
  if [[ -z "$appimage" ]]; then
    echo "ERROR: AppImage not produced by electron-builder" >&2
    exit 1
  fi
  chmod +x "$appimage"
  "$appimage" --appimage-extract >/dev/null

  install -d "$pkgdir/opt/hyuga-sound"
  cp -a squashfs-root/. "$pkgdir/opt/hyuga-sound/"

  # --- 2. Обёртка в /usr/bin ------------------------------------------
  # Симлинк на AppRun иногда ломается из-за $0-резолвинга, поэтому
  # используем маленький wrapper — 100% надёжно.
  install -d "$pkgdir/usr/bin"
  cat > "$pkgdir/usr/bin/hyuga-sound" <<'EOF'
#!/bin/sh
exec /opt/hyuga-sound/AppRun "$@"
EOF
  chmod 755 "$pkgdir/usr/bin/hyuga-sound"

  # --- 3. Desktop-файл -------------------------------------------------
  # Берём сгенерированный electron-builder'ом из squashfs-root и правим
  # Exec/Icon, потому что внутри AppImage они указывают на относительные
  # имена, которые вне /opt/hyuga-sound не работают.
  install -d "$pkgdir/usr/share/applications"
  local desktop
  desktop=$(find squashfs-root -maxdepth 1 -name '*.desktop' -print -quit)
  if [[ -n "$desktop" ]]; then
    sed -e 's|^Exec=.*|Exec=hyuga-sound %f|' \
        -e 's|^Icon=.*|Icon=hyuga-sound|' \
        "$desktop" > "$pkgdir/usr/share/applications/hyuga-sound.desktop"
    chmod 644 "$pkgdir/usr/share/applications/hyuga-sound.desktop"
  else
    cat > "$pkgdir/usr/share/applications/hyuga-sound.desktop" <<'EOF'
[Desktop Entry]
Name=Hyuga Sound
Comment=Guitar Toolkit
Exec=hyuga-sound %f
Icon=hyuga-sound
Terminal=false
Type=Application
Categories=AudioVideo;Audio;
EOF
  fi

  # --- 4. Иконка -------------------------------------------------------
  # Внутри AppImage иконка лежит рядом с .desktop, часто как <name>.png
  # или .DirIcon (симлинк). Копируем в hicolor.
  local icon
  icon=$(find squashfs-root -maxdepth 1 -name '*.png' -print -quit)
  [[ -z "$icon" && -e squashfs-root/.DirIcon ]] && icon=squashfs-root/.DirIcon
  if [[ -n "$icon" ]]; then
    install -Dm644 "$icon" \
      "$pkgdir/usr/share/icons/hicolor/1024x1024/apps/hyuga-sound.png"
  else
    install -Dm644 build/icon.png \
      "$pkgdir/usr/share/icons/hicolor/1024x1024/apps/hyuga-sound.png"
  fi

  # --- 5. MIME XML (если есть) ----------------------------------------
  if [[ -f dist/hyuga-sound-mime.xml ]]; then
    install -Dm644 dist/hyuga-sound-mime.xml \
      "$pkgdir/usr/share/mime/packages/hyuga-sound.xml"
  fi
}
