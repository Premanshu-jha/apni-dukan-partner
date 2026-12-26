#!/usr/bin/env bash
# Photographs both apps' real screens and builds the store pictures from them.
#   PARTNER, CUSTOMER  throwaway checkouts of each app's main with `npm ci` done. NEVER a working copy: this changes
#                      files in them (the clock, the sample salon's address, CUSTOMER_APP_ON_PLAY) and commits nothing.
#   FONTS              a folder with Roboto, Noto Sans (Devanagari, Telugu, Tamil, Kannada, Symbols, Symbols 2) TTFs
#   CHROMIUM           Chromium's program;  WORK  a scratch folder;  LANGS  en,hi,te
#   APP                partner or customer (default: both)
#   STEP               all (default), capture or compose
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
: "${PARTNER:?}" "${CUSTOMER:?}" "${FONTS:?}" "${CHROMIUM:?}" "${WORK:?}"
export LANGS=${LANGS:-en,hi,te} CHROMIUM WORK
sed "s#@FONTS@#$FONTS#g" "$here/fonts.conf" > "$WORK/fonts.conf"
export FONTCONFIG_FILE=$WORK/fonts.conf

capture() { # app, checkout, port
  local dir=$2
  cp "$here/clock.ts" "$dir/e2e/clock.ts"; cp "$here/sample.ts" "$dir/e2e/playSample.ts"
  cp "$here/$1.capture.ts" "$dir/e2e/play-pictures.capture.ts"; cp "$here/capture.config.ts" "$dir/play-pictures.config.ts"
  cd "$dir"
  VITE_KIRANA_ENABLED=false npx vite build --mode e2e > "$WORK/build-$1.log" 2>&1
  node node_modules/vite/bin/vite.js preview --mode e2e --port "$3" --strictPort > "$WORK/preview-$1.log" 2>&1 &
  local pid=$!
  trap 'kill '"$pid"' 2>/dev/null || true' EXIT
  sleep 3
  E2E_PORT=$3 RAW=$WORK/raw/$1 npx playwright test -c play-pictures.config.ts
  kill "$pid"; trap - EXIT
}
if [ "${STEP:-all}" != compose ]; then
  # What the partner app shows once the customer app is on Google Play
  sed -i 's/CUSTOMER_APP_ON_PLAY: boolean = false/CUSTOMER_APP_ON_PLAY: boolean = true/' "$PARTNER/src/lib/business.ts"
  # The customer app's fake backend has one fixed salon: ours, new (no ratings)
  sed -i "s/Shine Unisex Salon/Sample Style Salon/g; s/Shop 12, Kondapur Main Road/Shop 4, Main Road/g; s/area: 'Kondapur'/area: 'Yapral'/g; s/'500084'/'500087'/g; s/rating: { count: 12, average: 4.6, tags: \[{.*$/rating: { count: 0, average: null as number | null, tags: [] as { tag: string; label: string; count: number }[] },/" "$CUSTOMER/e2e/mockApi.ts"
  # A busy staff member is free again soon, not at 4:30 PM
  sed -i "/freeNow: free/s/16:30/11:20/g" "$PARTNER/e2e/mockApi.ts"
  [ "${APP:-partner}" = partner ] && capture partner "$PARTNER" "${PORT_P:-4391}" || [ -n "${APP:-}" ]
  [ "${APP:-customer}" = customer ] && capture customer "$CUSTOMER" "${PORT_C:-4392}" || [ -n "${APP:-}" ]
fi
if [ "${STEP:-all}" != capture ]; then
  cd "$PARTNER"   # for playwright and sharp
  node "$here/compose.mjs" && node "$here/check.mjs"
fi
