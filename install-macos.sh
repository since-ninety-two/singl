#!/bin/bash
# singl installer for macOS.
#   ./install-macos.sh                 -> installs into your default Firefox profile
#   ./install-macos.sh /path/to/profile -> installs into that profile
# Run it from Terminal.app: macOS "App Management" protection may block other apps
# from writing into /Applications/Firefox.app.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
APP="${FIREFOX_APP:-/Applications/Firefox.app}"
RES="$APP/Contents/Resources"
FFDIR="$HOME/Library/Application Support/Firefox"

test -d "$RES" || { echo "Firefox not found at $APP (set FIREFOX_APP=/path/to/Firefox.app)"; exit 1; }

# Pick the profile: argument, or the default profile of this Firefox install
PROFILE="${1:-}"
if [ -z "$PROFILE" ]; then
  REL="$(grep -h '^Default=.*default-release' "$FFDIR/installs.ini" 2>/dev/null | head -1 | cut -d= -f2- || true)"
  [ -z "$REL" ] && REL="$(grep -h '^Default=' "$FFDIR/installs.ini" 2>/dev/null | head -1 | cut -d= -f2- || true)"
  [ -z "$REL" ] && REL="$(awk -F= '/^\[Profile/{p="";d=0} $1=="Path"{p=$2} $1=="Default"&&$2=="1"{d=1} d&&p{print p; exit}' "$FFDIR/profiles.ini" 2>/dev/null || true)"
  [ -n "$REL" ] || { echo "Couldn't find your default profile. Pass it: ./install-macos.sh /path/to/profile (see about:profiles)"; exit 1; }
  case "$REL" in /*) PROFILE="$REL" ;; *) PROFILE="$FFDIR/$REL" ;; esac
fi
test -d "$PROFILE" || { echo "Profile folder not found: $PROFILE"; exit 1; }

if pgrep -xq firefox; then
  echo "Please quit Firefox first (Cmd+Q), then run this again."; exit 1
fi

# 1) Loader (global, but only does something in profiles that have chrome/*.uc.js)
cp "$HERE/loader/config.js" "$RES/config.js"
mkdir -p "$RES/defaults/pref"
cp "$HERE/loader/config-prefs.js" "$RES/defaults/pref/config-prefs.js"

# 2) Profile files (an existing userChrome.css is backed up, not merged)
mkdir -p "$PROFILE/chrome"
if [ -f "$PROFILE/chrome/userChrome.css" ] && ! cmp -s "$HERE/chrome/userChrome.css" "$PROFILE/chrome/userChrome.css"; then
  BK="$PROFILE/chrome/userChrome.css.before-singl-$(date +%Y%m%d-%H%M%S)"
  mv "$PROFILE/chrome/userChrome.css" "$BK"
  echo "Your old userChrome.css was backed up to: $BK"
fi
cp "$HERE/chrome/userChrome.css" "$HERE/chrome/singl.uc.js" "$PROFILE/chrome/"

# 3) Prefs: enable userChrome.css; don't close tabs on double-click (that gesture opens the bar)
touch "$PROFILE/user.js"
for p in 'user_pref("toolkit.legacyUserProfileCustomizations.stylesheets", true);' \
         'user_pref("browser.tabs.closeTabByDblclick", false);'; do
  grep -qF "$p" "$PROFILE/user.js" || echo "$p" >> "$PROFILE/user.js"
done

echo "singl installed into: $PROFILE"
echo "Start Firefox. Double-click a tab (or press Cmd+L) to open the address bar."
