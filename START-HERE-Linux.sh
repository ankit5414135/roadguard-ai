#!/bin/bash
cd "$(dirname "$0")"
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js is not installed. Install Node.js 20.6+ (LTS) from https://nodejs.org and run this again."; exit 1
fi
node scripts/setup-start.mjs
