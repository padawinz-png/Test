#!/bin/bash
# Builds Madplan.apk without Gradle. Needs ANDROID_HOME with platforms;android-34 and build-tools;35.0.0.
set -e
cd "$(dirname "$0")"
SDK=${ANDROID_HOME:-/opt/android-sdk}; BT=$SDK/build-tools/35.0.0; JAR=$SDK/platforms/android-34/android.jar
rm -rf build && mkdir -p build/gen build/classes build/dex
$BT/aapt2 compile --dir res -o build/res.zip
$BT/aapt2 link -o build/base.apk -I $JAR --manifest AndroidManifest.xml -A assets --java build/gen build/res.zip
javac --release 8 -classpath $JAR -d build/classes $(find src build/gen -name '*.java') 2>&1 | grep -v "warning: \[options\]" || true
$BT/d8 --release --lib $JAR --min-api 24 --output build/dex $(find build/classes -name '*.class')
cp build/base.apk build/unsigned.apk && (cd build/dex && zip -q ../unsigned.apk classes.dex)
$BT/zipalign -f 4 build/unsigned.apk build/aligned.apk
[ -f madplan.keystore ] || keytool -genkeypair -keystore madplan.keystore -storepass madplan -keypass madplan -alias madplan -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Madplan" >/dev/null 2>&1
$BT/apksigner sign --ks madplan.keystore --ks-pass pass:madplan --out Madplan.apk build/aligned.apk
$BT/apksigner verify Madplan.apk && echo "Built $(pwd)/Madplan.apk"
