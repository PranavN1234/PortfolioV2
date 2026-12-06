#!/usr/bin/env bash
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
python3 -m unittest discover -s ci -v
python3 ci/check.py
node --check ci/preview.cjs
if [[ -d assets/avatar/B02 ]]; then
  npm ci --prefix ci --ignore-scripts --no-audit --no-fund
  node ci/preview.cjs
fi
