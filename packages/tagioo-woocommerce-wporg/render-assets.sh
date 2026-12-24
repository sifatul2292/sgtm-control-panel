#!/bin/sh
# Render the WordPress.org icon, banners and screenshots from assets-src/*.html with headless Chrome.
# Output: svn/assets/{icon-128x128,icon-256x256,banner-772x250,banner-1544x500,screenshot-1…5}.png
set -eu
here=$(cd "$(dirname "$0")" && pwd)
chrome=${CHROME:-"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"}
out="$here/svn/assets"
mkdir -p "$out"

shot() { # html width height scale output
  "$chrome" --headless=new --disable-gpu --hide-scrollbars --default-background-color=00000000 \
    --force-device-scale-factor="$4" --window-size="$2,$3" \
    --screenshot="$5" "file://$here/assets-src/$1" >/dev/null 2>&1
  echo "Rendered $5"
}

shot icon.html 128 128 1 "$out/icon-128x128.png"
shot icon.html 128 128 2 "$out/icon-256x256.png"
shot banner.html 772 250 1 "$out/banner-772x250.png"
shot banner.html 772 250 2 "$out/banner-1544x500.png"
for n in 1 2 3 4 5; do shot "screenshots.html#$n" 1280 800 2 "$out/screenshot-$n.png"; done
