#!/bin/sh
# Copies the desktop app's screens from the bitcomp repo into client-app/, the demo on bitcomp.network/client.
# The app's own mock.js is swapped for client-demo.js, which plays the screens with example data.
set -e
APP=${1:-/home/claude/bitcomp/app/ui}
cd "$(dirname "$0")/../.."
rm -rf client-app && mkdir -p client-app/fonts
cp "$APP/app.css" "$APP/app.js" client-app/
cp "$APP"/fonts/Geist-*.woff2 "$APP"/fonts/GeistMono-*.woff2 client-app/fonts/
cp src/bitcomp/client-demo.js client-app/demo.js
sed -e 's#<script src="mock.js"></script>#<script src="demo.js"></script>#' \
    -e 's#<meta charset="utf-8">#<meta charset="utf-8">\n<meta name="robots" content="noindex">#' \
    -e 's#<title>Bitcomp</title>#<title>Bitcomp app (demo)</title>#' "$APP/index.html" > client-app/index.html
grep -q 'demo.js' client-app/index.html
echo "client-app: $(ls client-app | tr '\n' ' ')"
