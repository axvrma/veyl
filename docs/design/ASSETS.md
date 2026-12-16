# VEYL original assets

All logos are original repository-native SVG artwork. `shared/brand/icon.svg` is the dissolving geometric V; the wordmark and monochrome/violet variants accompany it. `pnpm brand` encodes 16/32/128-pixel extension icons, copies website SVGs, and creates the social preview using the website-only sharp development dependency. No generated logo text or third-party trademark is used.

The room and fictional person were created with the **built-in imagegen tool**, following the local imagegen skill, on 16 December 2026. No API/CLI fallback was used. These are clearly labelled illustrative media, not extension performance evidence or photographs of the author.

Final source paths are `shared/brand/room-source.png` and `shared/brand/person-source.png`. `node website/scripts/illustrations.mjs` encodes and arranges them into `website/public/assets/room.webp`, `person.webp` (with transparency) and `scene.webp` (poster). The same room/person layers feed the live WebGL demo with a mask derived from alpha. The desk foreground stays fixed. This does not perform segmentation or AI inference on visitors.

## Room prompt

Use case: photorealistic-natural. Asset: original illustrative hero demonstration background for VEYL, a premium cinematic browser-call extension. Create a wide 16:9 still photograph of an EMPTY architect-designed home studio seen at webcam eye level, centered seating space with a minimal charcoal desk at bottom edge and elegant dark office chair centered behind desk. Background warm charcoal plaster wall, shelving at left with a few books and ceramic objects, tall plant on far right, slim warm floor lamp at right, large dim window at far left, softly lit. Sophisticated near-black, charcoal, warm neutral materials with extremely subtle muted violet ambient accents. Symmetrical balanced composition, photographic realistic textures, soft cinematic light, inviting natural workspace, empty chair no person, no UI, no text, no branding, no watermarks. Leave the center half of frame visually calm for compositing a seated person later. Avoid neon, gradients, sci-fi, excessive plants.

## Transparent person prompt

Reference: the original empty-room image above, used for lighting and perspective only. Transparent-background output requested.

Use case: compositing. Create a transparent background cutout asset for the original illustrative VEYL demo, to be placed on the empty centered chair in the reference room. ONLY a realistic seated young adult South Asian man, short dark slightly curly hair, neatly trimmed stubble, charcoal dark crewneck shirt, relaxed friendly expression, looking straight toward the webcam. Head, shoulders and torso facing forward, right hand raised casually near shoulder mid finger snap. Natural cinematic warm soft light from left, muted violet rim light, photorealistic quality matching room. No room, no chair, no desk, no text, no UI. Transparent background with clean accurate alpha edge. Wide 16:9 canvas with person centered: head top around 20% image height, shoulders around 46%, torso extends below bottom edge; person occupies center 40% of image width. Leave side space transparent. This is an ORIGINAL FICTIONAL person, illustrative media, no real identity. Keep the canvas around the person fully transparent.

## Genuine product screenshots

`website/public/assets/popup.webp` and `controls.webp` are captures of the real rebranded extension, taken by `scripts/capture-extension.mjs`. The locally fulfilled Meet URL is a fixture, not a real meeting. Capture is disabled in the screenshot; camera/microphone access was never requested. `extension-screenshots.json` records dimensions, version and capture conditions. The website adds a decorative browser frame around the untouched UI image.
