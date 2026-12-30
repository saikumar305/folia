#!/usr/bin/env bash
# Build from the checked-out editor using Android's SDK build tools.
set -euo pipefail
cd "$(dirname "$0")/../.."
root="$PWD"
sdk="${ANDROID_HOME:?Set ANDROID_HOME to your Android SDK directory}"
tools="${BUILD_TOOLS:-$sdk/build-tools/36.0.0}"
platform="${ANDROID_JAR:-$sdk/platforms/android-36/android.jar}"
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
if [[ "${1:-apk}" == bundle ]]; then
  : "${BUNDLETOOL_JAR:?Set BUNDLETOOL_JAR to the bundletool-all JAR}"
  module="$work/base"
  mkdir -p "$module"/{manifest,dex}
  "$tools/aapt2" link --proto-format -I "$platform" --manifest "$src/AndroidManifest.xml" \
    -A "$root/dist" -o "$work/base.apk" "$work/resources.zip"
  unzip -q "$work/base.apk" -d "$module"
  mv "$module/AndroidManifest.xml" "$module/manifest/"
  mv "$work/classes.dex" "$module/dex/"
  (cd "$module" && zip -qr "$work/base.zip" .)
  java -jar "$BUNDLETOOL_JAR" build-bundle --modules="$work/base.zip" --output="$work/Folia.aab"
  java -jar "$BUNDLETOOL_JAR" validate --bundle="$work/Folia.aab"
  if [[ -n "${FOLIA_KEYSTORE:-}" ]]; then
    if [[ -z "${FOLIA_STORE_PASSWORD:-}" ]]; then
      echo "Set FOLIA_STORE_PASSWORD to sign the bundle" >&2
      exit 1
    fi
    alias="${FOLIA_KEY_ALIAS:-}"
    if [[ -z "$alias" ]]; then
      alias="$(keytool -list -keystore "$FOLIA_KEYSTORE" -storepass:env FOLIA_STORE_PASSWORD 2>/dev/null \
        | awk -F, '/PrivateKeyEntry/{print $1; exit}')"
      if [[ -z "$alias" ]]; then
        echo "Set FOLIA_KEY_ALIAS for the upload keystore" >&2
        exit 1
      fi
    fi
    cp "$work/Folia.aab" "$work/signed.aab"
    jarsigner -keystore "$FOLIA_KEYSTORE" -storepass:env FOLIA_STORE_PASSWORD \
      -sigalg SHA256withRSA -digestalg SHA-256 "$work/signed.aab" "$alias"
    verify_out="$(jarsigner -verify "$work/signed.aab")"
    grep -q "jar verified" <<< "$verify_out"
    mv "$work/signed.aab" "$out/Folia.aab"
    echo "Built signed $out/Folia.aab"
  else
    mv "$work/Folia.aab" "$out/Folia-unsigned.aab"
    echo "Built $out/Folia-unsigned.aab. Sign with your private upload key before submitting."
  fi
  exit 0
fi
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
