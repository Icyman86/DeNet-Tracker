#!/usr/bin/env bash
set -euo pipefail

root=$(cd "$(dirname "$0")/.." && pwd)
sdk=${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}
: "${sdk:?Set ANDROID_HOME to the Android SDK path.}"
: "${ANDROID_KEYSTORE:?Set ANDROID_KEYSTORE to the PKCS12 signing keystore.}"
: "${ANDROID_KEYSTORE_PASSWORD:?Set ANDROID_KEYSTORE_PASSWORD for signing.}"
tools="$sdk/build-tools/35.0.0"
platform="$sdk/platforms/android-35/android.jar"
alias=${ANDROID_KEY_ALIAS:-denet-tracker}
output="$root/dist/DeNet-Tracker-Android.apk"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir -p "$work/classes" "$work/dex" "$root/dist"
sources=("$root"/android/src/net/denet/tracker/*.java)

mkdir -p "$work/assets"
node "$root/scripts/dashboard-version.cjs" "$root/public/index.html" > "$work/assets/index.html"
cp "$root/public/style.css" "$work/assets/"
"$root/node_modules/.bin/esbuild" "$root/android/dashboard.js" --bundle --platform=browser \
  --format=iife --outfile="$work/assets/app.js"
cp "$root/android/ranking.html" "$work/assets/"
"$root/node_modules/.bin/esbuild" "$root/android/record.js" --bundle --platform=browser \
  --format=iife --outfile="$work/assets/record.js"
"$tools/aapt2" compile --dir "$root/android/res" -o "$work/resources.zip"
"$tools/aapt2" link -A "$work/assets" -I "$platform" --manifest "$root/android/AndroidManifest.xml" \
  -o "$work/base.apk" "$work/resources.zip"
if [[ -n ${ANDROID_ECJ_JAR:-} ]]; then
  java -jar "$ANDROID_ECJ_JAR" -source 8 -target 8 -proc:none \
    -classpath "$platform" -d "$work/classes" "${sources[@]}"
else
  javac -source 8 -target 8 -classpath "$platform" -d "$work/classes" "${sources[@]}"
fi
(cd "$work/classes" && zip -q -r "$work/classes.jar" .)
"$tools/d8" --min-api 26 --lib "$platform" --output "$work/dex" "$work/classes.jar"
zip -q -j "$work/base.apk" "$work/dex/classes.dex"
"$tools/zipalign" -f 4 "$work/base.apk" "$work/aligned.apk"
"$tools/apksigner" sign --ks "$ANDROID_KEYSTORE" --ks-key-alias "$alias" \
  --ks-pass env:ANDROID_KEYSTORE_PASSWORD --out "$output" "$work/aligned.apk"
"$tools/apksigner" verify --verbose --print-certs "$output"
"$tools/zipalign" -c 4 "$output"
