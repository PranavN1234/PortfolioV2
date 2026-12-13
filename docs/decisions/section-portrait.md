# Reverse the visible accessory before switching

**Applies to** src/components/Portrait.tsx, src/features/avatar/catalogue.ts, src/features/avatar/journey.ts, src/styles/publications.css, src/assets/engineering/headphones*.webp, src/assets/engineering/chef-hat.webp, src/assets/baking/chef-hat-still.webp, src/assets/engineering/phone.webp, src/assets/contact/phone-still.webp, ci/site.mjs, ci/baking.mjs, ci/contact.mjs

**Decision** Track the accessory on screen and its progress separately from the requested destination. Reverse the current clip to its neutral frame before starting another. Ignore stale image loads after a destination change. Keep one viewport anchor for the section portrait and aim the Home handoff at that same image box. Play section swaps at 45% of the source clip duration.

**Reason** A signed position around zero could represent the backpack and glasses. With headphones as a third choice, the destination alone cannot identify which clip to reverse if a visitor changes direction midway. Separate state lets the portrait reuse one clip per accessory instead of rendering every pair of transitions. A shared anchor prevents layout changes from moving the portrait mid-swap. Shorter playback keeps both legs responsive while leaving the source timing available to the Engineering inspector.

**Evidence** The [section controller](../../src/features/avatar/catalogue.ts) uses the shared neutral pose from the [avatar guide](../../assets/avatar/README.md). The [section checks](../../ci/site.mjs), [journal checks](../../ci/baking.mjs) and [postcard checks](../../ci/contact.mjs) cover interrupted removal, reduced motion and unavailable headphones, chef’s hat and phone sheets.
