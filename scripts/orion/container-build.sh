#!/usr/bin/env bash
# Orion Auth - build dentro do container (Linux). Ver docs/ANDROID-BUILD.md.
# Entrada: /input/source.tar (codigo), /output (saida). Variaveis:
#   MODE=test|build|lab           (padrao: build)
#   ORION_ENDPOINT            URL https do Museum (obrigatoria no build)
#   ORION_VERSION             ex. 1.0.0 (padrao 1.0.0)
#   ORION_BUILD_NUMBER        ex. 1 (padrao 1)
#   ORION_COMMIT              commit git embutido (obrigatorio no build)
#   SIGNING_KEY_PATH/SIGNING_KEY_ALIAS/SIGNING_KEY_PASSWORD/SIGNING_STORE_PASSWORD (opcional)
set -euo pipefail

MODE="${MODE:-test}"
VERSION="${ORION_VERSION:-1.0.0}"
BUILDNO="${ORION_BUILD_NUMBER:-1}"
OUT=/output
mkdir -p "$OUT" /work/src
tar -xf /input/source.tar -C /work/src
# Submodule simple-icons (git archive nao o inclui): fixado por SHA completo.
SI=/work/src/mobile/apps/auth/assets/simple-icons
SI_SHA="${SIMPLE_ICONS_SHA:-6dcfdc2f58f6150d7b097b5cab158d27413f6366}"
if [ ! -d "$SI/icons" ]; then
  rm -rf "$SI"; mkdir -p "$SI"
  git -C "$SI" init -q && git -C "$SI" remote add origin https://github.com/simple-icons/simple-icons.git
  git -C "$SI" fetch -q --depth 1 origin "$SI_SHA" && git -C "$SI" checkout -q FETCH_HEAD
fi
cd /work/src/mobile

echo "== Versoes =="; flutter --version; java -version 2>&1 | head -1; cargo --version
flutter pub get --enforce-lockfile
( cd /work/src/rust && cargo codegen frb auth ) 2>&1 | tail -20
if [ "$MODE" = "test" ]; then
  ( cd /work/src/rust && cargo build -p ente-auth-frb --features flutter --locked ) 2>&1 | tail -3
  export ENTE_AUTH_FRB_LIBRARY=/work/src/rust/target/debug/libente_auth_frb.so
  cd apps/auth
  flutter analyze --no-fatal-infos 2>&1 | tee "$OUT/analyze.log" || true
  flutter test --reporter expanded 2>&1 | tee "$OUT/test.log"
  exit 0
fi

: "${ORION_ENDPOINT:?ORION_ENDPOINT obrigatoria}"
: "${ORION_COMMIT:?ORION_COMMIT obrigatoria}"
case "$ORION_ENDPOINT" in https://*) ;; *) echo "ORION_ENDPOINT deve ser https://"; exit 1;; esac
case "$ORION_ENDPOINT" in https://api.ente.com*) echo "Endpoint publico do Ente nao permitido"; exit 1;; esac

cd apps/auth
FLAVOR=orion; OUTNAME="Orion-Auth-v${VERSION}-release.apk"; REPORT_DIR="$OUT"
if [ "$MODE" = "lab" ]; then
  # LAB: CA publica do laboratorio como ancora adicional, SOMENTE neste flavor.
  [ -f /input/ca/orion-lab-ca.crt ] || { echo "CA do lab ausente em /input/ca"; exit 1; }
  mkdir -p android/app/src/orionlab/res/raw
  cp /input/ca/orion-lab-ca.crt android/app/src/orionlab/res/raw/orion_lab_ca.crt
  FLAVOR=orionlab; OUTNAME="Orion-Auth-v${VERSION}-lab.apk"; REPORT_DIR="$OUT/lab"
  mkdir -p "$REPORT_DIR"
fi
export ORG_GRADLE_PROJECT_orionCommit="$ORION_COMMIT"
flutter build apk --flavor "$FLAVOR" --release \
  --build-name "$VERSION" --build-number "$BUILDNO" \
  --dart-define=endpoint="$ORION_ENDPOINT" \
  --dart-define=cronetHttpNoPlay=true 2>&1 | tee "$REPORT_DIR/build.log"

APK_DIR=build/app/outputs/flutter-apk
APK=$(ls "$APK_DIR"/app-"$FLAVOR"-release*.apk | head -1)
cp "$APK" "$REPORT_DIR/$OUTNAME"
cd "$REPORT_DIR"
sha256sum "$OUTNAME" | tee "$OUTNAME.sha256"
BT=$(ls -d "$ANDROID_HOME"/build-tools/* | tail -1)
"$BT/apksigner" verify --verbose --print-certs "$OUTNAME" > apksigner.txt 2>&1 || true
cat apksigner.txt
"$BT/aapt2" dump badging "$OUTNAME" | head -5 > badging.txt || true
cat badging.txt
( cd /work/src/mobile && flutter pub deps --style=list > "$REPORT_DIR/dependencies.txt" 2>&1 || true )
echo "commit=$ORION_COMMIT version=$VERSION+$BUILDNO flavor=$FLAVOR" > build-info.txt