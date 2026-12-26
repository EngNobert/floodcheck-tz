#!/usr/bin/env bash
# Builds FloodCheck.apk with the Android SDK tools only (no Gradle). Run in Git Bash from this folder: ./build.sh
# Signing: floodcheck-app.jks and its password file floodcheck-app.pass stay on this computer (.gitignore) and are made on the first run.
set -e
cd "$(dirname "$0")"
SDK="${ANDROID_HOME:-$LOCALAPPDATA/Android/Sdk}"; SDK="$(cygpath -u "$SDK")"
export JAVA_HOME="${JAVA_HOME:-/c/Program Files/Android/Android Studio/jbr}"; export PATH="$JAVA_HOME/bin:$PATH"
BT="$SDK/build-tools/36.0.0"; JAR="$(cygpath -m "$SDK/platforms/android-36/android.jar")"
rm -rf build; mkdir -p build/classes
"$BT/aapt2" compile --dir res -o build/res.zip
"$BT/aapt2" link -o build/base.apk -I "$JAR" --manifest AndroidManifest.xml --min-sdk-version 23 --target-sdk-version 34 --version-code 2 --version-name 2.0 build/res.zip
javac -encoding UTF-8 -source 8 -target 8 -nowarn -classpath "$JAR" -d build/classes src/tz/floodcheck/app/*.java
java -cp "$(cygpath -m "$BT/lib/d8.jar")" com.android.tools.r8.D8 --release --min-api 23 --lib "$JAR" --output build $(find build/classes -name '*.class')
(cd build && "$JAVA_HOME/bin/jar" uf base.apk classes.dex)
"$BT/zipalign" -f 4 build/base.apk build/aligned.apk
if [ ! -f floodcheck-app.jks ]; then
  (umask 077; head -c 24 /dev/urandom | base64 | tr -d '/+=\n' > floodcheck-app.pass)
  keytool -genkeypair -keystore floodcheck-app.jks -storepass:file floodcheck-app.pass -keypass:file floodcheck-app.pass -alias floodcheck -keyalg RSA -keysize 3072 -validity 10000 -dname "CN=FloodCheck TZ" >/dev/null 2>&1
fi
java -jar "$(cygpath -m "$BT/lib/apksigner.jar")" sign --ks floodcheck-app.jks --ks-pass file:floodcheck-app.pass --out ../FloodCheck.apk build/aligned.apk
java -jar "$(cygpath -m "$BT/lib/apksigner.jar")" verify --print-certs ../FloodCheck.apk | head -2
rm -rf build ../FloodCheck.apk.idsig
ls -l ../FloodCheck.apk
