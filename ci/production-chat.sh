#!/usr/bin/env bash
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
export WRANGLER_SEND_METRICS=false
npm run build:chat
# Serve only the preview assets. No Worker or model should be needed here.
(
  python3 -m http.server 8891 --bind 127.0.0.1 --directory out/chat-worker/client &
  pid=$!
  trap 'kill "$pid" 2>/dev/null || true' EXIT
  node ci/check-chat-isolation.mjs
)
npm run build:production
server=out/production/server
node_modules/.bin/wrangler deploy --dry-run --config "$server/wrangler.json"
# Never pass a real AI binding to Wrangler dev, even in local mode.
node --input-type=module <<'NODE'
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
const dir = 'out/production/server/';
const config = JSON.parse(readFileSync(dir + 'wrangler.json'));
assert.equal(config.name, 'portfoliov2');
assert.equal(config.vars.CHATBOT_ENABLED, 'true');
assert.equal(config.ai.binding, 'AI');
assert.equal(config.main, 'entry.mjs');
assert.deepEqual(config.ratelimits[0].simple, {limit:5, period:60});
delete config.ai;
config.main = 'fixture.mjs';
writeFileSync(dir + 'local.json', JSON.stringify(config));
NODE
cat > "$server/fixture.mjs" <<'JS'
import app from './entry.mjs';
import { withEnv } from 'cloudflare:workers';
export { ChatBudget } from './entry.mjs';
const AI = { run: async () => ({choices:[{message:{content:'[0,1]'}}]}) };
export default {
  fetch(request, env, ctx) {
    return withEnv({...env, AI}, () => app.fetch(request, env, ctx));
  }
};
JS
if curl -s http://127.0.0.1:8890/ >/dev/null; then echo "Port 8890 is busy" >&2; exit 1; fi
state=$(mktemp -d)
node_modules/.bin/wrangler dev --local --config "$server/local.json" \
  --persist-to "$state" --ip 127.0.0.1 --port 8890 --show-interactive-dev-session=false &
pid=$!
trap 'kill "$pid" 2>/dev/null || true; rm -rf "$state"; rm -f "$server/local.json" "$server/fixture.mjs"' EXIT
for i in {1..30}; do
  kill -0 "$pid"
  if curl -fs http://127.0.0.1:8890/ >/dev/null; then
    node ci/knowledge-chat.mjs --local-worker
    exit 0
  fi
  sleep 1
done
exit 1
