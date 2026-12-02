#!/bin/bash
set -euo pipefail
project="$(cd "$(dirname "$0")/.." && pwd -P)"
destination="${1:-$HOME/Desktop/Movel.app}"
if [[ -e "$destination" ]] &&
   [[ "$(/usr/libexec/PlistBuddy -c 'Print CFBundleIdentifier' "$destination/Contents/Info.plist" 2>/dev/null || true)" != 'local.movel.launcher' ]]; then
    printf 'Will not replace %s because it is not the Movel launcher.\n' "$destination" >&2
    exit 1
fi
build="$(mktemp -d)"
trap 'rm -rf "$build"' EXIT
app="$build/Movel.app"
mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources"
cat > "$app/Contents/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
    <key>CFBundleDisplayName</key><string>Movel</string>
    <key>CFBundleName</key><string>Movel</string>
    <key>CFBundleExecutable</key><string>Movel</string>
    <key>CFBundleIdentifier</key><string>local.movel.launcher</string>
    <key>CFBundlePackageType</key><string>APPL</string>
    <key>CFBundleVersion</key><string>1</string>
    <key>CFBundleShortVersionString</key><string>1.0</string>
    <key>NSHighResolutionCapable</key><true/>
</dict></plist>
PLIST
printf '%s\n' "$project" > "$app/Contents/Resources/project.txt"
xcrun swiftc "$project/macos/Movel.swift" -O -o "$app/Contents/MacOS/Movel"
codesign --force --sign - "$app"
ditto "$app" "$destination"
printf 'Installed %s\n' "$destination"
