#!/bin/bash
# singl uninstaller for macOS.
#   ./uninstall-macos.sh [/path/to/profile]
# Removes the loader from Firefox.app and singl.uc.js from the profile.
# Your userChrome.css is left alone: delete it or restore your backup
# (userChrome.css.before-singl-*) yourself.
set -uo pipefail
APP="${FIREFOX_APP:-/Applications/Firefox.app}"
RES="$APP/Contents/Resources"
FFDIR="$HOME/Library/Application Support/Firefox"
rm -f "$RES/config.js" "$RES/defaults/pref/config-prefs.js"
echo "Loader removed from $APP"

PROFILE="${1:-}"
if [ -z "$PROFILE" ]; then
  REL="$(grep -h '^Default=.*default-release' "$FFDIR/installs.ini" 2>/dev/null | head -1 | cut -d= -f2- || true)"
  [ -z "$REL" ] && REL="$(grep -h '^Default=' "$FFDIR/installs.ini" 2>/dev/null | head -1 | cut -d= -f2- || true)"
  [ -n "$REL" ] && case "$REL" in /*) PROFILE="$REL" ;; *) PROFILE="$FFDIR/$REL" ;; esac
fi
if [ -n "$PROFILE" ] && [ -f "$PROFILE/chrome/singl.uc.js" ]; then
  rm -f "$PROFILE/chrome/singl.uc.js"
  echo "Removed singl.uc.js from $PROFILE"
  echo "Now remove or restore $PROFILE/chrome/userChrome.css (singl's CSS hides the address bar without the script)."
fi
