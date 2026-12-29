# Accepted portfolio behavior

[The avatar contract](../assets/avatar/README.md) defines the public assets and clip names. Preserve these observable behaviors when updating the bundle.

- Home starts bare. The 2.5-second greeting finishes at rest. Projects uses headphones, Publications glasses, Baking a chef’s hat, Résumé a tie and collar, and Contact a phone.
- A section gesture ends in a stable hold. Reverse it back to rest before equipping another item. Switching sections must never leave two items visible. All five chat entry poses return to the same bare character before the camera moves.
- Keep the hat and hands in frame on desktop and mobile. Reduced motion loads the matching transparent still without requesting the GLB.
- Keep source scenes, reference photos, private documents, local paths and review recordings outside the published package.

The foundation page presents the introduction, a keyboard-accessible link to Pranav’s GitHub projects and the existing still portrait. It works at 390 and 1440 px with JavaScript disabled and without downloading the 3D model. Website layouts, content approval, live chat and release remain separate decisions. New behavior begins in a scoped issue and becomes accepted through owner review.

All six sections and the sticky header share an ivory background (`#FFFAEF`). The background stays fixed in color as the active section changes. Journey and Publications cards use vanilla (`#FFF4DB`). Section headings use charcoal with a berry square. Baking keeps walnut text and raspberry accents inside the journal.

In side-by-side layouts, the Journey card and route map share their top and bottom edges. The Publications subject index aligns the same way with the selected paper. Stacked layouts size each part to its content.

Home keeps its selected resting layout and introduction and shows accessible icon links to confirmed social profiles. Journey and Engineering open from both header menus and retain direct section links. Publications opens the research catalogue. Engineering follows Publications in the page and navigation. Baking follows Engineering in both menus. Contact follows Baking and closes the page. The Wave button plays the Home greeting. The character keeps the same appearance at rest and during the wave at both sizes. Home fills the opening viewport. Journey fills at least the space beneath the sticky header and expands for longer cards. The portrait picks up its one-shoulder backpack during the scroll and settles below the board at the lower right. Returning to Home reverses the transition. Reduced motion skips the gesture. The playhead and counter track the wave while the avatar is on its Home line.

On Home, moving the mouse within 160 CSS pixels of the portrait frame starts one wave. The portrait grows smoothly to 108% as the pointer approaches. Staying nearby never loops the wave. Tapping the Home portrait also plays the greeting. From Journey onward, approaching the corner portrait enlarges it to 104%. Zoom works as soon as the backpack settles, even if the pointer is already there and scrolling stops short of the Journey link destination. Hovering over or tapping the corner portrait never plays a wave. Both sizes stay anchored at the bottom and return to normal as the pointer moves away. Reduced motion keeps the matching still at normal size. The Engineering frame viewer remains independent.

The head follows the mouse across the entire page at both sizes, including during the Home wave. The outline stays steady as the face turns and tiny pointer movements leave a settled head still. Looking toward a distant pointer keeps the arms at rest and the portrait at normal size. The head eases back on pointer exit or loss of window focus. Tracking pauses during travel and accessory changes, then resumes at the current pointer location. Touch and reduced motion skip tracking.

Keep the warm brown skin tone and glossy highlights of the original Home portrait in every gaze direction, during waves and through accessory changes. The portrait stays solid as it shrinks toward Journey and grows on the way back. Starting to scroll during a greeting eases the zoom and hand back to rest.

Journey opens on NYU Tandon. The yellow work route and blue education route contain five selectable stops, with a transfer between NYU IT and Tandon. Desktop puts the map beside the card and shows years at each stop. Phone puts the map above the card and keeps dates in the card. Native station controls support keyboard and JavaScript-free navigation.

Publications keeps the portrait at the lower right. On phones the text scrolls above a dedicated portrait margin. From Journey it removes the backpack before putting on glasses. Selecting another paper keeps the glasses on. Reduced motion shows the matching still. The subject index lists the IJSI journal article and three IEEE conference papers. Each record preserves its published byline, venue, year and DOI. The conference records also link to IEEE Xplore. The proposed research questions carry a sample label.

Engineering pairs a visible result with an explanation of the problem, the implementation choice and its trade-off. The explanation stays available without motion or 3D. Visitors can explore the example with a keyboard or touch without having to drag. The corner portrait uses the Projects headphones after removing the Publications glasses.

The viewer opens on the Home wave and also offers the backpack, glasses, headphones, chef’s hat, tie and phone. Picking another sprite leaves the corner portrait in headphones. Reduced motion allows manual frame selection. A failed selection keeps the previous sprite usable.

Baking opens a journal of eight bakes from @bakedasfrn. Matcha cheesecake bars come first, followed by strawberry panna cotta and then paan tres leches. Each entry pairs a photo with a process note, date and link to the original post. The journal uses a two-page spread on desktop and a single page on phones. The chef’s hat replaces the headphones and stays on while the visitor browses.

Previous, Next, the arrow keys and a swipe on the print turn the page. All bakes lets visitors jump to an entry. Selecting the print opens its photos. Both dialogs close with Escape and return focus to the opener. Reduced motion switches entries immediately. The opening photo, note and links remain available without JavaScript.

Contact shows a cobalt postcard with a selectable email address, GitHub and LinkedIn links and a way back to Home. The address stays readable on a 320 px phone. It opens the visitor’s email app and can be copied without one. If clipboard access fails, select the address for manual copying. Without JavaScript, keep the address and links and omit the copy button.

The corner portrait puts away the chef’s hat before answering the phone. Keep the controls clear of both portraits. Reduced motion and an unavailable phone animation use the phone still.

An explicitly enabled production build offers approved portfolio Q&A on the original domain without a query parameter. Static builds omit chat. In both the production chat build and the opt-in preview, Home keeps the wave. Show the speech bubble beside the docked avatar from Journey onward, clear of accessories. Returning Home closes chat and clears the conversation.

Visitors can type common questions about Pranav’s background, work, education,
projects and publications. Show cited examples for broad questions. Ask for
clarification without a Contact link when multiple records match a specific topic.
Keep the Contact fallback for unsupported claims.
