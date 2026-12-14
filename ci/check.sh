#!/usr/bin/env bash
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
python3 -I .agents/skills/capture-knowledge/knowledge.py check
python3 -B -m unittest discover -s tests -v
python3 -m unittest discover -s ci -v
python3 ci/check.py
node --check ci/preview.cjs
npm ci --prefix ci --ignore-scripts --no-audit --no-fund
node ci/preview.cjs
export ASTRO_TELEMETRY_DISABLED=1
npm ci --ignore-scripts --no-audit --no-fund
npm run check
npm run build
node ci/site.mjs
python3 ci/pages.py dist
