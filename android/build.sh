#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
: "${ANDROID_JAR:?Set ANDROID_JAR to the SDK 35 android.jar}"
: "${BUILD_TOOLS:?Set BUILD_TOOLS to the Android SDK build-tools 35 folder}"
: "${SIGN_STORE:?Provide a private keystore outside this repository}"
: "${SIGN_PASSWORD:?Provide the keystore password in the environment}"
export PATH="$BUILD_TOOLS:$PATH"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
mkdir -p "$work/src" "$work/classes" "$work/dex" ../downloads
aapt2 compile --dir res -o "$work/res.zip"
aapt2 link -o "$work/base.apk" -I "$ANDROID_JAR" --manifest AndroidManifest.xml --java "$work/src" "$work/res.zip"
java -m jdk.compiler/com.sun.tools.javac.Main -source 8 -target 8 -bootclasspath "$ANDROID_JAR:$BUILD_TOOLS/core-lambda-stubs.jar" -d "$work/classes" ArenaActivity.java "$work/src/app/overplay/arena/R.java"
d8 --min-api 26 --lib "$ANDROID_JAR" --output "$work/dex" "$work/classes/app/overplay/arena/"*.class
(cd "$work/dex" && zip -q "$work/base.apk" classes.dex)
zipalign -f 4 "$work/base.apk" "$work/align.apk"
apksigner sign --ks "$SIGN_STORE" --ks-key-alias overplay --ks-pass env:SIGN_PASSWORD --v4-signing-enabled false --out "$work/release.apk" "$work/align.apk"
apksigner verify --verbose --print-certs "$work/release.apk"
zipalign -c 4 "$work/release.apk"
cp "$work/release.apk" ../downloads/OverPlay-Arena.apk
