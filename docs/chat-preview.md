# Corner Avatar chat preview (PRA-64)

Run `npm run dev` and open `/?chat=preview`. Home keeps its wave and has no chat launcher. Scroll to Journey or a later section. Click the corner portrait or the speech bubble beside it, or focus
**Ask about Pranav** and press Enter. Try **How does the avatar wave?**,
then “Tell me more”. In Publications, pick a paper and ask “Who wrote it?”.
The example replies use site content and the selected paper's citation.
This preview does not use the API, retrieval records, a model or persistent storage.

The avatar toggles a compact speech bubble. Send appears as you type.
Returning to Home, pressing Escape or a second click closes chat and discards the last 20 turns.
Stop cancels a pending reply. Clear also removes history. Try `/limit` and
`/error` to exercise Retry. Unrecognized questions offer Contact.

The preview temporarily hides the section portrait and uses one neutral
[frame sheet](../src/assets/chat/think.webp) at 24 fps. It plays thinking
while waiting and nods once on success. Reduced motion stays at rest.
The original portrait and accessories return on close. The development
gate in Astro keeps both the UI and its animation out of the static build.

With the locked root and ci packages and Chrome installed, run
`node ci/chat-preview.mjs`. Check physical phone keyboards and screen
reader announcements manually before enabling any visitor-facing route.

See [approved knowledge mode](knowledge-chat.md) for the separate API-backed preview.
