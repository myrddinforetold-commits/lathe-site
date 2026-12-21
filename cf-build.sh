#!/bin/sh
# Cloudflare Pages build: publish only the site's own files (not the Vercel or Cloudflare config) into dist/.
set -e
rm -rf dist && mkdir -p dist
cp *.html *.txt *.xml *.ico *.svg *.png *.jpg *.webmanifest _headers _redirects _routes.json dist/
cp -r m h b client-app news lab dist/
# NFL lab: give every build its own script URLs. Cloudflare tells browsers to keep JS and CSS for hours, so without
# this a returning visitor runs the old code. Internal imports get the same stamp so each module loads once.
V=$(printf '%s' "${CF_PAGES_COMMIT_SHA:-dev}" | cut -c1-8)
L=dist/lab/nfl
sed -i "s#\"app\.js\"#\"app.js?v=$V\"#; s#\"app\.css\"#\"app.css?v=$V\"#" $L/index.html
sed -i -E "s#'\./js/([a-z]+)\.js'#'./js/\1.js?v=$V'#g; s#'js/game\.js'#'js/game.js?v=$V'#" $L/app.js
sed -i -E "s#'\./(routes|field)\.js'#'./\1.js?v=$V'#g" $L/js/field.js $L/js/special.js
