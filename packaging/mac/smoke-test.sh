#!/bin/bash
# Opens a freshly built DesignTrace.app and checks that it really runs:
#
#   bash packaging/mac/smoke-test.sh build/mac-arm64/DesignTrace.app [screenshot.png]
#
#   1. the app starts and its engine (the Node.js inside the app) answers
#   2. the engine refuses anyone without the app's key
#   3. when the app goes away, the engine stops with it
#
# Uses throwaway folders, so it never touches a real ~/.designtrace.
set -euo pipefail

APP="$(cd "$1" && pwd)"
SHOT="${2:-}"
URL="http://127.0.0.1:47615"
VERSION="$(sed -n 's/.*"version": *"\([^"]*\)".*/\1/p' "$APP/Contents/Resources/app/package.json" | head -1)"
export DESIGNTRACE_HOME="$(mktemp -d)"
export DESIGNTRACE_LAUNCH_AGENTS="$(mktemp -d)"

if curl -fs -m 2 "$URL/api/health" >/dev/null; then echo "Something already answers on $URL. Quit DesignTrace first."; exit 1; fi

"$APP/Contents/MacOS/DesignTrace" &
PID=$!
trap 'kill $PID 2>/dev/null || true' EXIT

HEALTH=""
for _ in $(seq 1 80); do
  if HEALTH="$(curl -fs -m 2 "$URL/api/health")"; then break; fi
  if ! kill -0 $PID 2>/dev/null; then echo "The app exited."; cat ~/Library/Logs/DesignTrace.log 2>/dev/null || true; exit 1; fi
  sleep 0.5
done
echo "1. engine answers: $HEALTH"
echo "$HEALTH" | grep -q '"app":"designtrace"'
echo "$HEALTH" | grep -q "\"version\":\"$VERSION\""
pgrep -f "$APP/Contents/Resources/node" >/dev/null
echo "   and it is the Node.js inside the app"

CODE="$(curl -s -o /dev/null -w '%{http_code}' "$URL/api/state")"
[ "$CODE" = "403" ]
CODE="$(curl -s -o /dev/null -w '%{http_code}' "$URL/?k=guess")"
[ "$CODE" = "403" ]
echo "2. without the key: refused"

if [ -n "$SHOT" ]; then
  sleep 4
  screencapture -x "$SHOT" 2>/dev/null && echo "   screenshot saved to $SHOT" || echo "   (no screenshot on this machine)"
fi

kill $PID
for _ in $(seq 1 30); do
  if ! curl -fs -m 1 "$URL/api/health" >/dev/null; then echo "3. app closed: engine stopped with it"; exit 0; fi
  sleep 0.5
done
echo "The engine is still running after the app was closed."
exit 1
