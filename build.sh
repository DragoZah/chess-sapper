#!/usr/bin/env bash
# Сборка APK на Ubuntu/Debian:
#   sudo apt install aapt apksigner zipalign android-sdk-platform-23 apktool zip default-jdk
#   ./build.sh
set -euo pipefail
cd "$(dirname "$0")"
JAR=${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}
SMALI=${SMALI_JAR:-/usr/share/java/smali.jar}
KS=${KEYSTORE:-debug.keystore}
PASS=${KEYSTORE_PASS:-android}
rm -rf out && mkdir out
if [ ! -f "$KS" ]; then
  keytool -genkeypair -keystore "$KS" -storepass "$PASS" -keypass "$PASS" -alias app \
    -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Chess Sapper"
fi
if command -v smali >/dev/null; then
  smali a -o out/classes.dex android/smali
else
  java -cp "$(ls /usr/share/java/*.jar | paste -sd:)" org.jf.smali.Main a -o out/classes.dex android/smali
fi
aapt package -f -M android/AndroidManifest.xml -S android/res -A web -I "$JAR" -F out/unsigned.apk
(cd out && zip -q unsigned.apk classes.dex)
zipalign -f 4 out/unsigned.apk out/aligned.apk
apksigner sign --ks "$KS" --ks-key-alias app --ks-pass "pass:$PASS" --out out/ChessSapper.apk out/aligned.apk
apksigner verify out/ChessSapper.apk
echo "Готово: out/ChessSapper.apk"
