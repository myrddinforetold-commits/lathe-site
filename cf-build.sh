#!/bin/sh
# Cloudflare Pages build: publish only the site's own files (not the Vercel or Cloudflare config) into dist/.
set -e
rm -rf dist && mkdir -p dist
cp *.html *.txt *.xml *.ico *.svg *.png *.jpg *.webmanifest _headers _redirects _routes.json dist/
cp -r m h b client-app news lab dist/
