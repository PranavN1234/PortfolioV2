# Portfolio Q&A preview

## Try the approved snapshot locally

Use the Node version in .nvmrc and run `npm ci` and `npm ci --prefix ci`.
Start `CHAT_KB=1 npm run dev` and visit `/?chat=knowledge`. Home keeps the wave.
Open the corner avatar in Journey and ask “Tell me about your Amazon experience”.
Expect Growth Advisor and a source. Ask about salary and expect Contact.
In Publications, choose a paper and ask “Who wrote it?”. The selected title
is supplied as context. Close or return Home to forget the conversation.
This mode runs real retrieval with deterministic answers and no model.

The existing `/?chat=preview` demonstration uses canned replies in normal dev mode.
The default static build and wrangler.json remain unchanged. The switches are
independent of release approval. A query string alone cannot enable inference.

## Verify before release

- Run `node --test tests/*.mjs` for the approved benchmark, lifecycle, HTTP contract,
  provider doubles, interruption and quota. Run `node ci/knowledge-chat.mjs` and
  `node ci/chat-preview.mjs` with Chrome installed. Run the normal CI checks too.
- Run `npm run build:chat` in a clean checkout. Verify out/chat-worker/client contains
  index.html and no raw knowledge data. The generated configuration is in
  out/chat-worker/server/wrangler.json. Keep this output separate from dist.
- The preview configuration names a separate target to prevent accidental replacement
  of the portfolio. It has no public route, sessions or logs enabled. Do not deploy
  without approval, an access policy and a review of all bindings and migrations.
- Keep the free plan. Preview deployment would provision one SQLite-backed Durable
  Object for the UTC day and reservation count only. A per-location limiter allows
  five requests per IP per minute. Up to 150 model attempts per UTC day are reserved
  before inference, including failed calls. The account neuron limit may run out first.
- With a separately authorized private preview, set CHATBOT_ENABLED to the string
  true only there. Check missing evidence, 429, outage, recovery and cancellation.
  Verify the live model response format, latency, CPU, charged neurons and retention.
  Do not capture bodies, reasoning or visitor histories. Use public test questions only.

## Answer policy

Only approved current revisions are included in the server snapshot. No GitHub
requests are made at runtime. The server derives citations. For one short fact,
answer directly. For a multi-sentence record, GPT-OSS 20B selects up to two sentences.
Malformed selections fall back to the verified passage. Unavailable inference
returns 502, deadline 504 and disabled 503. Stop cancels the browser fetch. A
cancelled request can still consume provider quota. No generated URLs or free-form
model text are rendered. Relevance still needs human evaluation.

## Refresh and rollback

Disable chat first for withdrawals or uncertain freshness. Bump revisions and
retain tombstones. Validate the snapshot against current main, run the benchmark
and rebuild. Confirm removed content is absent from answers, follow-ups and
citations on the replacement instance. Do not serve an older bundle or rely on
process memory across releases. Rebuild prior code with current approved data
for rollback. Keep chat off until the current revision is independently confirmed.
No automated cross-deployment revocation store exists in this preview.
