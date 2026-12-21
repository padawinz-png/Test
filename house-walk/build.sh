#!/bin/bash
# Builds HouseWalk.apk without Gradle. Needs Node, a JDK, and ANDROID_HOME with
# platforms;android-34 and build-tools;35.0.0.
set -euo pipefail
cd "$(dirname "$0")"
SDK=${ANDROID_HOME:-/opt/android-sdk}; BT=$SDK/build-tools/35.0.0; JAR=$SDK/platforms/android-34/android.jar
rm -rf build && mkdir -p build/gen build/classes build/dex build/assets
[ -d node_modules ] || npm ci
npm run --silent bundle
cp web/index.html build/assets/
"$BT/aapt2" compile --dir res -o build/res.zip
"$BT/aapt2" link -o build/base.apk -I "$JAR" --manifest AndroidManifest.xml -A build/assets --java build/gen build/res.zip
javac -Xlint:-options --release 8 -classpath "$JAR" -d build/classes $(find src build/gen -name '*.java')
"$BT/d8" --release --lib "$JAR" --min-api 24 --output build/dex $(find build/classes -name '*.class')
cp build/base.apk build/unsigned.apk && (cd build/dex && zip -q ../unsigned.apk classes.dex)
"$BT/zipalign" -f 4 build/unsigned.apk build/aligned.apk
# Every update must be signed with this same key, or Android refuses to install it.
[ -f housewalk.keystore ] || keytool -genkeypair -keystore housewalk.keystore -storepass housewalk -keypass housewalk -alias housewalk -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=House Walk"
"$BT/apksigner" sign --v4-signing-enabled false --ks housewalk.keystore --ks-pass pass:housewalk --out HouseWalk.apk build/aligned.apk
"$BT/apksigner" verify HouseWalk.apk && echo "Built $(pwd)/HouseWalk.apk"
