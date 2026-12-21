#!/usr/bin/env bash
# Build from the checked-out editor using Android's SDK build tools.
set -euo pipefail
cd "$(dirname "$0")/../.."
root="$PWD"
sdk="${ANDROID_HOME:?Set ANDROID_HOME to your Android SDK directory}"
tools="${BUILD_TOOLS:-$sdk/build-tools/35.0.0}"
platform="${ANDROID_JAR:-$sdk/platforms/android-35/android.jar}"
src="$root/android/app/src/main"
out="$root/android/build"
mkdir -p "$out"
work="$(mktemp -d "$out/work.XXXXXXXX")"
trap 'rm -rf "$work"' EXIT

npm run build
mkdir "$work/classes"
compiler=(javac)
if [[ -n "${ECJ_JAR:-}" ]]; then compiler=(java -jar "$ECJ_JAR"); fi
"${compiler[@]}" -source 8 -target 8 -proc:none -classpath "$platform" \
  -d "$work/classes" "$src"/java/in/saikumar/folia/*.java
"$tools/d8" --release --min-api 29 --lib "$platform" --output "$work" \
  "$work"/classes/in/saikumar/folia/*.class
"$tools/aapt2" compile --dir "$src/res" -o "$work/resources.zip"
"$tools/aapt2" link -I "$platform" --manifest "$src/AndroidManifest.xml" \
  -A "$root/dist" -o "$work/unsigned.apk" "$work/resources.zip"
(cd "$work" && zip -q -0 unsigned.apk classes.dex)
"$tools/zipalign" -f 4 "$work/unsigned.apk" "$work/aligned.apk"

# Keep the development key outside the repository for subsequent local installs.
key="${FOLIA_KEYSTORE:-$HOME/.android/folia-video.p12}"
if [[ -z "${FOLIA_KEYSTORE:-}" ]]; then
  export FOLIA_STORE_PASSWORD=android
  if [[ ! -e "$key" ]]; then
    mkdir -p "$(dirname "$key")"
    (umask 077; keytool -genkeypair -keystore "$key" -storetype PKCS12 \
      -storepass:env FOLIA_STORE_PASSWORD -alias folia -keyalg RSA -keysize 3072 \
      -validity 10000 -dname "CN=Folia Local Build")
  fi
fi
"$tools/apksigner" sign --ks "$key" --ks-pass env:FOLIA_STORE_PASSWORD \
  --v4-signing-enabled false --out "$out/Folia.apk" "$work/aligned.apk"
"$tools/apksigner" verify --verbose "$out/Folia.apk"
"$tools/zipalign" -c 4 "$out/Folia.apk"
echo "Built $out/Folia.apk"
