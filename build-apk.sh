#!/bin/bash
# Reconstrói o APK do Jogo de Tabuleiro (build manual, sem Gradle — o Gradle
# não funciona na VM onde o APK foi criado pela primeira vez, porque a
# comunicação do daemon via TCP loopback é bloqueada pelo sandbox).
# Requer: JDK 17 em ~/workspace/jdk17 e Android SDK em
# ~/workspace/android-sdk (platforms;android-35, build-tools;35.0.0,
# platform-tools). Rode a partir da raiz deste repositório:
#     bash build-apk.sh
set -e
export JAVA_HOME=/home/hatch/workspace/jdk17
export PATH="$JAVA_HOME/bin:$PATH"
SDK=/home/hatch/workspace/android-sdk
ROOT="$(cd "$(dirname "$0")" && pwd)"
N="$ROOT/native"

# Sincroniza o HTML atual para dentro do app
cp "$ROOT/www/index.html" "$N/assets/index.html"

# Restaura os ícones do lançador (guardados em base64 em icons-b64/, pois os
# PNGs não podem ser versionados pelo push de snapshot UTF-8 do conector)
mkdir -p "$N/res/mipmap-hdpi" "$N/res/mipmap-mdpi" "$N/res/mipmap-xhdpi"
base64 -d "$N/icons-b64/ic_launcher-hdpi.b64" > "$N/res/mipmap-hdpi/ic_launcher.png"
base64 -d "$N/icons-b64/ic_launcher-mdpi.b64" > "$N/res/mipmap-mdpi/ic_launcher.png"
base64 -d "$N/icons-b64/ic_launcher-xhdpi.b64" > "$N/res/mipmap-xhdpi/ic_launcher.png"

cd "$N"
rm -rf build && mkdir -p build/classes build/dex
javac --release 11 -cp "$SDK/platforms/android-35/android.jar" -d build/classes \
  src/com/ronaldo/jogodetabuleiro/MainActivity.java
(cd build/classes && jar --create --file ../app.jar com)
"$SDK/build-tools/35.0.0/d8" --min-api 23 \
  --lib "$SDK/platforms/android-35/android.jar" \
  --output build/dex build/app.jar
"$SDK/build-tools/35.0.0/aapt2" compile --dir res -o build/compiled-res.zip
"$SDK/build-tools/35.0.0/aapt2" link -o build/app-unsigned.apk \
  --manifest AndroidManifest.xml -I "$SDK/platforms/android-35/android.jar" \
  --min-sdk-version 23 --target-sdk-version 35 \
  -A assets --auto-add-overlay build/compiled-res.zip
(cd build/dex && zip -q ../app-unsigned.apk classes.dex)
if [ ! -f debug.keystore ]; then
  keytool -genkeypair -keystore debug.keystore -storepass android -keypass android \
    -alias androiddebugkey -keyalg RSA -keysize 2048 -validity 10000 \
    -dname "CN=Android Debug,O=Android,C=US" 2>/dev/null
fi
"$SDK/build-tools/35.0.0/zipalign" -f 4 build/app-unsigned.apk build/app-aligned.apk
"$SDK/build-tools/35.0.0/apksigner" sign --ks debug.keystore \
  --ks-pass pass:android --key-pass pass:android \
  --out build/JogoDeTabuleiro.apk build/app-aligned.apk
"$SDK/build-tools/35.0.0/apksigner" verify build/JogoDeTabuleiro.apk
cp build/JogoDeTabuleiro.apk /home/hatch/workspace/goals/board-game-with-land-water-and-economy/files/JogoDeTabuleiro.apk
cp "$ROOT/www/index.html" /home/hatch/workspace/goals/board-game-with-land-water-and-economy/files/JogoDeTabuleiro.html
file build/JogoDeTabuleiro.apk
ls -la build/JogoDeTabuleiro.apk
