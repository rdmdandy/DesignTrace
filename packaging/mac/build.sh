#!/bin/bash
# Builds DesignTrace.app and a .dmg for one kind of Mac. Run on a Mac with the
# Xcode command line tools:
#
#   bash packaging/mac/build.sh arm64     Apple chip (M1 and later)
#   bash packaging/mac/build.sh x86_64    Intel
#
# The app is: a small Swift menu-bar program + Node.js + this repo's core/ and cli/.
# Output: build/mac-<arch>/DesignTrace-<version>-mac-<apple-chip|intel>.dmg
#
# The app is signed "ad hoc" (no paid Apple developer account), so macOS asks
# the person to confirm the first time they open it. See packaging/mac/README.md.
set -euo pipefail

ARCH="${1:-$(uname -m)}"
case "$ARCH" in
  arm64)  NODE_ARCH=arm64; LABEL=apple-chip ;;
  x86_64) NODE_ARCH=x64;   LABEL=intel ;;
  *) echo "Use arm64 or x86_64."; exit 1 ;;
esac
NODE_LINE="${DESIGNTRACE_NODE_LINE:-latest-v22.x}"   # Node 22 runs on macOS 11 and later

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
HERE="$ROOT/packaging/mac"
VERSION="$(sed -n 's/.*"version": *"\([^"]*\)".*/\1/p' "$ROOT/package.json" | head -1)"
OUT="$ROOT/build/mac-$ARCH"
APP="$OUT/DesignTrace.app"
RES="$APP/Contents/Resources"

rm -rf "$OUT"
mkdir -p "$APP/Contents/MacOS" "$RES/app"

echo "== Node.js for $NODE_ARCH, straight from nodejs.org, checked against its published checksum"
BASE="https://nodejs.org/dist/$NODE_LINE"
curl -fsSL --retry 3 "$BASE/SHASUMS256.txt" -o "$OUT/SHASUMS256.txt"
TARBALL="$(grep -o "node-v[0-9.]*-darwin-$NODE_ARCH\.tar\.gz" "$OUT/SHASUMS256.txt" | head -1)"
[ -n "$TARBALL" ] || { echo "No Node.js build for darwin-$NODE_ARCH in $BASE"; exit 1; }
curl -fsSL --retry 3 "$BASE/$TARBALL" -o "$OUT/$TARBALL"
(cd "$OUT" && grep " $TARBALL\$" SHASUMS256.txt | shasum -a 256 -c -)
tar -xzf "$OUT/$TARBALL" -C "$OUT"
NODE_DIR="$OUT/${TARBALL%.tar.gz}"
cp "$NODE_DIR/bin/node" "$RES/node"
cp "$NODE_DIR/LICENSE" "$RES/node-LICENSE.txt"
echo "   $TARBALL"

echo "== DesignTrace $VERSION"
cp -R "$ROOT/core" "$ROOT/cli" "$RES/app/"
cp "$ROOT/package.json" "$ROOT/LICENSE" "$RES/app/"
mkdir -p "$RES/app/docs"
cp "$ROOT/docs/guide.html" "$RES/app/docs/"

echo "== the menu-bar program"
swiftc -O -swift-version 5 -target "$ARCH-apple-macos12.0" \
  -o "$APP/Contents/MacOS/DesignTrace" "$HERE/main.swift" -framework Cocoa -framework WebKit
sed "s/__VERSION__/$VERSION/g" "$HERE/Info.plist" > "$APP/Contents/Info.plist"

echo "== icon"
ICONS="$ROOT/design/icons"   # drawn by scripts/icons.js
SET="$OUT/AppIcon.iconset"
mkdir -p "$SET"
for size in 16 32 128 256 512; do
  cp "$ICONS/mac-$size.png" "$SET/icon_${size}x${size}.png"
  cp "$ICONS/mac-$((size * 2)).png" "$SET/icon_${size}x${size}@2x.png"
done
iconutil -c icns "$SET" -o "$RES/AppIcon.icns"
cp "$ICONS/menubar-18.png" "$RES/MenuBar.png"
cp "$ICONS/menubar-36.png" "$RES/MenuBar@2x.png"
echo "   AppIcon.icns and the menu bar icon"

echo "== sign (ad hoc) and check"
codesign --force --sign - "$APP"
codesign --verify --strict "$APP"
file "$APP/Contents/MacOS/DesignTrace" "$RES/node"
lipo -archs "$APP/Contents/MacOS/DesignTrace" | grep -qx "$ARCH"
lipo -archs "$RES/node" | grep -qx "$ARCH"

echo "== disk image"
STAGE="$OUT/dmg"
mkdir -p "$STAGE"
cp -R "$APP" "$STAGE/"
ln -s /Applications "$STAGE/Applications"
cp "$ROOT/docs/guide.html" "$STAGE/DesignTrace guide.html"
DMG="$OUT/DesignTrace-$VERSION-mac-$LABEL.dmg"
# hdiutil sometimes guesses the size too small ("No space left on device") or finds the
# volume busy; give it the size and a few tries
SIZE_MB=$(( $(du -sm "$STAGE" | cut -f1) + 60 ))
for attempt in 1 2 3 4; do
  if hdiutil create -volname "DesignTrace" -srcfolder "$STAGE" -size "${SIZE_MB}m" -ov -format UDZO "$DMG" >/dev/null; then break; fi
  [ "$attempt" = 4 ] && { echo "Could not make the disk image."; exit 1; }
  echo "   disk image attempt $attempt failed, trying again"
  sleep 5
done
hdiutil verify "$DMG" >/dev/null
rm -rf "$STAGE" "$OUT/$TARBALL" "$NODE_DIR" "$OUT/AppIcon.iconset"
echo "Built $DMG ($(du -h "$DMG" | cut -f1))"
