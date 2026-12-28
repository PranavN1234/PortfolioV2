# Portfolio knowledge base

These JSON files contain public source material for Pranav Iyer’s portfolio. They are separate from the website build and the local mock responder. Review status controls eligibility for future chatbot answers. Everything committed here is publicly readable, including earlier revisions.

- [Experience](experience.json)
- [Education](education.json)
- [Certifications](certifications.json)
- [Projects](projects.json)
- [Publications](publications.json)

## Add or update a record

1. Copy an entry in the relevant file. For new material, choose a unique, permanent ID and start at revision 1.
2. Check the facts against the linked public sources. Preserve publication bylines and distinguish project descriptions from personal contributions.
3. For edits, keep the ID, increment the revision and refresh the sources. Set new and edited records to `pending_review`.
4. Only mark a record `approved` after owner review. To withdraw an entry, increment the revision and set it to `revoked`. Future retrieval should use only approved current revisions.

Keep credentials, private notes, contact details and visitor conversations out of these files.

## Reading the shared snapshot

Call createKnowledge() from src/knowledge/service.ts and refresh it with the five parsed files.
Search, getById and getByType expose copies of approved items. getLatest(limit) orders
optional publishedAt dates (YYYY-MM-DD) newest first, then stable ID. Undated items
remain searchable. Optional tags assist search. relatedIds only links approved items.
A future connector can use a stable provider-prefixed ID and emit pending records for review.

Refresh rejects conflicting duplicates, clears reads on invalid input and remembers
removed IDs in this process. Keep tombstones and bump revisions. A fresh process
cannot detect a rolled-back file by itself. Disable chat during rollback, verify the
current approved snapshot independently and redeploy current content with any older
code before re-enabling. Never restore a withdrawn snapshot to recover service.

Run node --test tests/knowledge.test.mjs tests/retrieval.test.mjs for offline examples.
