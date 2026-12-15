#!/bin/sh
set -eu

BIN="$1"
shift

# Only wrap the desktop app. Other cargo-run binaries (such as haid) run unchanged.
if [ "$(basename -- "$BIN")" != "how-am-i-doing" ]; then
  exec "$BIN" "$@"
fi

ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
BIN_DIR=$(CDPATH= cd -- "$(dirname -- "$BIN")" && pwd)
APP="$BIN_DIR/how am i doing.app"
CONTENTS="$APP/Contents"
MACOS_DIR="$CONTENTS/MacOS"
RESOURCES_DIR="$CONTENTS/Resources"
EXE_NAME="how-am-i-doing"

mkdir -p "$MACOS_DIR" "$RESOURCES_DIR"

cp "$BIN" "$MACOS_DIR/$EXE_NAME.new"
chmod +x "$MACOS_DIR/$EXE_NAME.new"
mv -f "$MACOS_DIR/$EXE_NAME.new" "$MACOS_DIR/$EXE_NAME"

if [ -f "$ROOT/src-tauri/icons/icon.icns" ]; then
  cp "$ROOT/src-tauri/icons/icon.icns" "$RESOURCES_DIR/icon.icns.new"
  mv -f "$RESOURCES_DIR/icon.icns.new" "$RESOURCES_DIR/icon.icns"
fi

if [ -d "$ROOT/src-tauri/infoplist" ]; then
  cp -R "$ROOT/src-tauri/infoplist/." "$RESOURCES_DIR/"
fi

# Start with the base bundle metadata, then layer the user-facing overrides from Info.plist.
PLIST="$CONTENTS/Info.plist.new"
cat > "$PLIST" <<'EOF'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
	<key>CFBundleDevelopmentRegion</key>
	<string>English</string>
	<key>CFBundleExecutable</key>
	<string>how-am-i-doing</string>
	<key>CFBundleIconFile</key>
	<string>icon.icns</string>
	<key>CFBundleIdentifier</key>
	<string>com.matthias.howamidoing</string>
	<key>CFBundleInfoDictionaryVersion</key>
	<string>6.0</string>
	<key>CFBundlePackageType</key>
	<string>APPL</string>
	<key>CFBundleShortVersionString</key>
	<string>0.1.0</string>
	<key>CFBundleVersion</key>
	<string>0.1.0</string>
	<key>LSMinimumSystemVersion</key>
	<string>10.13</string>
	<key>NSHighResolutionCapable</key>
	<true/>
</dict>
</plist>
EOF

if [ -f "$ROOT/src-tauri/Info.plist" ]; then
  /usr/libexec/PlistBuddy -c "Merge \"$ROOT/src-tauri/Info.plist\"" "$PLIST" >/dev/null
fi
mv -f "$PLIST" "$CONTENTS/Info.plist"

exec "$MACOS_DIR/$EXE_NAME" "$@"
