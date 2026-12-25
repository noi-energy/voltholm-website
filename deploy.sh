#!/usr/bin/env bash
# Deploy ./site to voltholm.com
# Bucket gs://noi-voltholm-site (GCP project joinnoi), served by the shared
# noi-website-https load balancer (IP 8.232.59.134) via backend bucket voltholm-backend.
# Uploads mirror the original publish: gzip stored. Cache: HTML 5 min; CSS, JS, fonts
# 1 year (immutable); everything else 1 day. Because CSS/JS are cached for a year, the
# ?v= on their links in every HTML page is set at deploy time from a hash of their contents.
#
# Usage:
#   ./deploy.sh            dry run: lists what would be uploaded and removed
#   ./deploy.sh --go       publish
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
STAGE="$(mktemp -d)"; trap 'rm -rf "$STAGE"' EXIT
cp -R "$ROOT/site/." "$STAGE/"
cd "$STAGE"

# Cache-bust CSS/JS: replace ?v=<anything> with a content hash of styles.css + site.js
VER=$(cat styles.css site.js 2>/dev/null | shasum -a 256 | cut -c1-10)
find . -name '*.html' -print0 | xargs -0 perl -pi -e "s/\\?v=[0-9a-zA-Z]+/?v=$VER/g"

PROJECT=joinnoi
BUCKET=gs://noi-voltholm-site
GZ="html,css,js,svg,xml,txt,json"

local_files=$(find . -type f ! -name '.DS_Store' | sed 's|^\./||' | sort)
remote_files=$(gcloud storage ls -r "$BUCKET/**" --project "$PROJECT" | sed "s|^$BUCKET/||" | grep -v '/$' | sort)
stale=$(comm -13 <(echo "$local_files") <(echo "$remote_files"))

if [[ "${1:-}" != "--go" ]]; then
  echo "Dry run. Asset version: $VER. Would upload:"; echo "$local_files" | sed 's/^/  + /'
  echo "Would remove from bucket:"; [[ -n "$stale" ]] && echo "$stale" | sed 's/^/  - /' || echo "  (nothing)"
  echo "Re-run with --go to publish."
  exit 0
fi

html=$(echo "$local_files" | grep '\.html$' || true)
long=$(echo "$local_files" | grep -E '\.(css|js|woff2)$' || true)
other=$(echo "$local_files" | grep -v -E '\.(html|css|js|woff2)$' || true)

for f in $html; do
  gcloud storage cp "$f" "$BUCKET/$f" -z "$GZ" --project "$PROJECT" --quiet \
    --cache-control="public, max-age=300" --content-type="text/html; charset=utf-8"
done
for f in $long; do
  gcloud storage cp "$f" "$BUCKET/$f" -z "$GZ" --project "$PROJECT" --quiet \
    --cache-control="public, max-age=31536000, immutable"
done
for f in $other; do
  gcloud storage cp "$f" "$BUCKET/$f" -z "$GZ" --project "$PROJECT" --quiet \
    --cache-control="public, max-age=86400"
done
# "cp -z" also stores Cache-Control: no-transform, which makes the CDN hand raw gzip to clients that
# do not ask for compression (some crawlers, link checkers and assistants). Reset it on every text file.
reset_cache() { # $1 = Cache-Control value, rest = files
  local cc="$1"; shift
  [[ $# -gt 0 ]] || return 0
  gcloud storage objects update "${@/#/$BUCKET/}" --cache-control="$cc" --project "$PROJECT" --quiet
}
reset_cache "public, max-age=300" $html
reset_cache "public, max-age=31536000, immutable" $long
reset_cache "public, max-age=86400" $other

for f in $stale; do
  gcloud storage rm "$BUCKET/$f" --project "$PROJECT" --quiet
done

echo "Deployed. Check https://voltholm.com (HTML cache is 5 minutes)."
