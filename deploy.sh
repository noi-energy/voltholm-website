#!/usr/bin/env bash
# Deploy ./site to voltholm.com
# Bucket gs://noi-voltholm-site (GCP project joinnoi), served by the shared
# noi-website-https load balancer (IP 8.232.59.134) via backend bucket voltholm-backend.
# Uploads mirror the original publish: gzip stored, HTML cached 5 min, assets 1 day.
#
# Usage:
#   ./deploy.sh            dry run: lists what would be uploaded and removed
#   ./deploy.sh --go       publish
set -euo pipefail
cd "$(dirname "$0")/site"

PROJECT=joinnoi
BUCKET=gs://noi-voltholm-site
GZ="html,css,js,svg,xml,txt,json"

local_files=$(find . -type f ! -name '.DS_Store' | sed 's|^\./||' | sort)
remote_files=$(gcloud storage ls -r "$BUCKET/**" --project "$PROJECT" | sed "s|^$BUCKET/||" | grep -v '/$' | sort)
stale=$(comm -13 <(echo "$local_files") <(echo "$remote_files"))

if [[ "${1:-}" != "--go" ]]; then
  echo "Dry run. Would upload:"; echo "$local_files" | sed 's/^/  + /'
  echo "Would remove from bucket:"; [[ -n "$stale" ]] && echo "$stale" | sed 's/^/  - /' || echo "  (nothing)"
  echo "Re-run with --go to publish."
  exit 0
fi

html=$(echo "$local_files" | grep '\.html$' || true)
other=$(echo "$local_files" | grep -v '\.html$' || true)

for f in $html; do
  gcloud storage cp "$f" "$BUCKET/$f" -z "$GZ" --project "$PROJECT" --quiet \
    --cache-control="public, max-age=300" --content-type="text/html; charset=utf-8"
done
for f in $other; do
  gcloud storage cp "$f" "$BUCKET/$f" -z "$GZ" --project "$PROJECT" --quiet \
    --cache-control="public, max-age=86400"
done
for f in $stale; do
  gcloud storage rm "$BUCKET/$f" --project "$PROJECT" --quiet
done

echo "Deployed. Check https://voltholm.com (HTML cache is 5 minutes)."
