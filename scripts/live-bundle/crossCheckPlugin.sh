#!/usr/bin/env bash
# Runs the updater plugin's OWN Android decryption code (CryptoCipher.java from
# the npm package) against a bundle signed by sign-bundle.ts, so a format slip
# shows here and not on a student's phone. Needs a JDK (javac, java).
#
#   scripts/live-bundle/crossCheckPlugin.sh [zip] [plugin-version]
#
# zip defaults to a fresh zip of dist-capacitor (npm run build:capacitor first).
# Re-run it whenever the plugin version changes: v9 changes the checksum format.
# Checks: the signed bundle is accepted and decrypts to the same bytes; a bundle
# signed with another key is refused.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
VERSION="${2:-8.54.2}"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

ZIP="${1:-}"
if [ -z "$ZIP" ]; then
  ZIP="$WORK/bundle.zip"
  (cd "$ROOT/dist-capacitor" && zip -qr -9 "$ZIP" .)
fi

# The plugin's source, straight from npm.
(cd "$WORK" && npm pack -q "@capgo/capacitor-updater@$VERSION" >/dev/null && tar xzf ./*.tgz)
SRC="$WORK/package/android/src/main/java/ee/forgr/capacitor_updater"
J="$WORK/java"
mkdir -p "$J/android/util" "$J/ee/forgr/capacitor_updater"
cp "$SRC/CryptoCipher.java" "$J/ee/forgr/capacitor_updater/"

# Android's Base64 and the plugin's Logger, stubbed with plain Java.
cat > "$J/android/util/Base64.java" <<'EOF'
package android.util;
public final class Base64 {
  public static final int DEFAULT = 0;
  public static byte[] decode(byte[] in, int flags) { return java.util.Base64.getMimeDecoder().decode(in); }
  public static byte[] decode(String in, int flags) { return java.util.Base64.getMimeDecoder().decode(in); }
}
EOF
cat > "$J/ee/forgr/capacitor_updater/Logger.java" <<'EOF'
package ee.forgr.capacitor_updater;
public class Logger {
  public void error(String m) { System.err.println("plugin error: " + m); }
  public void debug(String m) {}
  public void info(String m) {}
}
EOF
cat > "$J/Check.java" <<'EOF'
import ee.forgr.capacitor_updater.*;
import java.io.File;
import java.nio.file.*;
public class Check {
  public static void main(String[] a) throws Exception {
    CryptoCipher.setLogger(new Logger());
    String pub = Files.readString(Path.of(a[0]));
    File enc = new File(a[1]);
    String sessionKey = a[2], checksum = a[3];
    String expected = CryptoCipher.decryptChecksum(checksum, pub);
    CryptoCipher.decryptFile(enc, pub, sessionKey);
    String actual = CryptoCipher.calcChecksum(enc);
    byte[] plain = Files.readAllBytes(enc.toPath());
    byte[] orig = Files.readAllBytes(Path.of(a[4]));
    if (!expected.equals(actual) || !java.util.Arrays.equals(plain, orig)) {
      System.out.println("MISMATCH expected=" + expected + " actual=" + actual);
      System.exit(1);
    }
    System.out.println("ACCEPTED sha256=" + actual);
  }
}
EOF
javac -nowarn -d "$J/out" $(find "$J" -name '*.java') 2>&1 | grep -v '^Note:' || true

sign() { # <keydir> <prefix>
  LIVE_BUNDLE_SIGNING_KEY_FILE="$1/live-bundle-private.pem" \
    npx --prefix "$ROOT" tsx "$ROOT/scripts/live-bundle/sign-bundle.ts" "$ZIP" "$2" >/dev/null
}
field() { node -e "process.stdout.write(require('$1').$2)"; }

npx --prefix "$ROOT" tsx "$ROOT/scripts/live-bundle/sign-bundle.ts" --keygen "$WORK/keys" >/dev/null
npx --prefix "$ROOT" tsx "$ROOT/scripts/live-bundle/sign-bundle.ts" --keygen "$WORK/other" >/dev/null

echo "plugin $VERSION, zip $(wc -c < "$ZIP") bytes"
sign "$WORK/keys" "$WORK/good"
echo -n "signed with the right key: "
java -cp "$J/out" Check "$WORK/keys/live-bundle-public.pem" "$WORK/good.zip.enc" \
  "$(field "$WORK/good.json" sessionKey)" "$(field "$WORK/good.json" checksum)" "$ZIP"

sign "$WORK/other" "$WORK/forged"
echo -n "signed with another key: "
if java -cp "$J/out" Check "$WORK/keys/live-bundle-public.pem" "$WORK/forged.zip.enc" \
  "$(field "$WORK/forged.json" sessionKey)" "$(field "$WORK/forged.json" checksum)" "$ZIP" 2>/dev/null; then
  echo "FAIL: a bundle signed with another key was accepted"
  exit 1
fi
echo "REFUSED (as it must be)"
echo "crossCheckPlugin: PASS"
