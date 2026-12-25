#!/bin/bash
# Double-click to start DesignTrace on a Mac (or run it in a terminal on Linux).
# Needs Node.js 20 or newer: https://nodejs.org (install once, the LTS version).
cd "$(dirname "$0")" || exit 1
for p in /usr/local/bin /opt/homebrew/bin; do
  if ! command -v node >/dev/null 2>&1 && [ -x "$p/node" ]; then PATH="$p:$PATH"; fi
done
if ! command -v node >/dev/null 2>&1; then
  echo "DesignTrace needs Node.js. Install the LTS version from https://nodejs.org and open this file again."
  read -r -p "Press Return to close." _
  exit 1
fi
echo "DesignTrace: keep this window open. Close it to stop."
exec node cli/designtrace.js open
