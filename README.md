# Folia Studio 1.10.0

Photo editing puts **Replace media** first. Choose **Crop**, **Shape**, **Paper**, **Size** or **Layers** for related controls. Videos also have **Clip**. Removing a slide with layers asks for confirmation. If slide removal was the last saved edit, **Undo** can restore it after reloading.

## Layer order

Open **Layers** and drag the grip on the left of a row. Move up to bring an object forward, or down to place it behind others. Drag near the edge to scroll. With a keyboard, focus the grip and use ↑ or ↓. Unlock a layer before dragging it. Undo restores the previous order.

## Slide timeline

Tap the slide count above the canvas to open the timeline. Tap a thumbnail to jump to it. Swipe to browse, or hold and drag a thumbnail to reorder. On desktop, drag directly. The arrows move the active slide one place. Undo and Redo work for the whole move.

Slide colors and editable layers move together. A layer crossing a seam follows its center, so check its new neighbors before exporting. Unrotated photos already spanning the entire carousel stay fixed. Moving a wide photo into the middle keeps it attached to its slide.

## Slide backgrounds and animated stickers

In **Background**, choose a numbered slide and pick a color. Choose a gradient to edit its top and bottom colors, or select a solid swatch. Use **Apply background to all slides** to copy it across the carousel. Move or resize full-bleed photos to reveal the background.

Choose **Stickers → Animated GIFs** for six local loops. Drag, scale, rotate and recolor them like any other sticker. On the web, **Save sticker GIF** downloads a transparent loop in the selected color. The carousel exports an animated still slide as a five-second MP4. Video slides keep their clip timing. Reduced motion pauses editor animations, and **Play slide** previews the exported motion. This picker uses built-in designs only.

## Templates and touch editing

Open **Layouts → Template gallery** to browse 36 editable three-slide designs. Filter by Travel, Everyday, Celebrations, Love, Food, Creators, Shop, Events or Portfolio. Search by name, caption or sticker. Select a design to preview its slides, then choose **Use template** to apply it or **Back** to return to your results. Previews use your media tray in order and repeat items when needed. You can edit a sample template before importing media. Import fills its sample frames and keeps captions, crops, colors and custom titles. Undo restores the previous canvas.

Swipe to browse, then tap a layer to select it. Drag to move, pinch to resize or twist to rotate. On photos and clips, drag the right or bottom handle to adjust one dimension. Use **Crop** to pinch and drag the image inside its frame, then tap **Done**. The hand tool pans without changing layers.

## Wavy text and effects

Choose **Hollow text** for transparent outlined lettering or **Neon glow** for soft luminous titles. Both are also available under text effects on existing captions. Choose **Text → Wavy text** and type over the sample. For an existing caption or bubble, open **Edit** and raise **Wave height** to reveal **Waves**. Use **Letter spacing** to spread letters along the curve or on straight captions. New wavy text starts at 14 (0.14 em). Zero restores the original spacing. Short words use fewer waves to keep letters readable. Pick an effect and its color independently. Choose **Plain** and set wave height to zero to reset both.

## Lettering and doodles

Choose **Stickers → Doodle arrows** for a falling leaf trail, loops and waves. In **Text**, choose a starter style, a styled preset, a one-tap **Font pairing** (added as one undo step), or a text bubble. Captions support multiple lines and **Left**, **Center** or **Right** alignment. Change the typeface (grouped by Sans, Display, Serif, Handwritten and Mono), colors, alignment and bubble style in **Edit**. Fourteen bundled Latin fonts work locally, including Archivo Black, Oswald, DM Serif Display, Plus Jakarta Sans, Satisfy and Syne. See public/font-licenses.txt for credits.

Arrange photos and clips across Instagram carousel slides. All rendering, audio mixing and draft storage run locally.

## Shapes and stickers

Select a photo or clip and choose **Edit → Shape**. Oval follows the frame, so set equal width and height for a circle. Use Crop and Focus to position the image. Shape and Torn paper replace one another. Original clears the shape.

Use the **Stickers** collection menu to jump to Botanical, Getaway, Studio or other packs. Choose **All stickers** for arrows, scrapbook decorations, solid shapes and classic symbols. Tap a design to add it, then adjust its color, angle and size.

## Torn paper

Select a photo or clip, tap **Edit → Paper**, and choose a single edge or **All** under **Torn paper**. Adjust **Tear depth** to change the contour. Choose **Off** for straight edges. On phones the panel has its own scrolling area and the canvas fits above it. Tap **Done** to return to the full editor. In landscape, the controls can sit alongside the preview.

## Make a carousel

1. Choose **Media → Add photos & videos**. The first import replaces the untouched demo. To keep its design, select a layer and choose **Edit → Replace media**.
2. Choose a layout. **Diptych** stacks two items. **Postcards** uses six. For **Panorama**, set the slide count first and put a wide clip first in the tray.
3. Tap a layer, then drag to move it or pull the corner to resize. **Edit** controls cropping, rotation, start and end times, and clip mute.
4. Optionally use **Media → Add music**. The track starts on each slide, loops if needed and turns stills into five-second videos.
5. Choose **Preview** and swipe to inspect each slide. Use **Play slide** for motion and **Export carousel** to continue directly to export.
6. Choose **Export** and keep the app open. On Android, tap **Save to Gallery**, then **Share saved media**. In Instagram select the numbered slides in order.

## Files and limits

- JPEG stills go to `Pictures/Folia`. MP4 videos go to `Movies/Folia`. The browser also offers individual slide downloads and a **Download all** button (allow multiple downloads if your browser prompts, or retry individual slides).
- Prefer H.264 MP4 with AAC audio. Other sources depend on the device decoder. The editor uses WebCodecs for H.264 and a bundled AAC encoder when needed.
- Up to 20 slides, 60 seconds per clip, 24 fps output, 1080 pixels wide with a 720-pixel fallback on supported devices. Shorter clips hold their last frame. Long or high-resolution projects can run out of local memory or storage.
- Each project draft is stored locally in IndexedDB. Older `.folia.zip` backups can still be reopened via **Import backup** under **Projects**. **Start blank** retains the media tray. **Clear local project** removes it. Export before clearing app data.
- Android 10+ with a current Android System WebView and H.264 encoder is required for video export. The Android package includes the editor and codecs and requests no internet or broad storage access. Sharing uses Android's share sheet.
- Folia Studio installs as `in.saikumar.folia.studio` alongside Folia Video. Existing app data stays with the previous installation.

## Development

Use Node.js 22.18+ or 24 LTS.

```sh
npm ci
npm run dev
npm run check
```

Pull requests to `main` and pushes to `main` run Prettier, Oxlint, tests and a production build with TypeScript checks on Node.js 22.18.0 and 24. Run `npm run check` locally or use `npm run format:check`, `npm run lint` and `npm test` individually. Use `npm run format` to apply formatting.

GitHub Pages uses GitHub Actions as its publishing source. The Deploy Pages workflow runs after successful push CI on `main`, builds the tested commit with `npm run build -- --base=./`, and publishes `dist/` while pruning previews for closed PRs. The live [`version.txt`](https://saikumar305.github.io/folia/version.txt) records the deployed commit SHA. To preview a same-repo PR under `/pr-<number>/`, add the **`preview`** label on the PR (updates automatically on new pushes, removed when unlabeled or closed) or trigger **Actions → Deploy Pages → Run workflow** on `main` with `pr_number` (or `gh workflow run pages.yml -f pr_number=<N> -f action=deploy|remove`). No manual pushes to `gh-pages` are needed.

For Android, set `ANDROID_HOME` to an SDK with Platform 36 and Build Tools 36.0.0. Install JDK 17 or 21, Bash and zip, then run `npm run android`. The script signs and verifies `android/build/Folia.apk`. Keep the generated local development key at `~/.android/folia-video.p12` for subsequent installs, or supply a single-key keystore via `FOLIA_KEYSTORE` and `FOLIA_STORE_PASSWORD`. Never commit signing credentials. For in-place updates from GitHub Actions APKs, add both `FOLIA_KEYSTORE_BASE64` (base64-encoded single-key keystore) and `FOLIA_STORE_PASSWORD` under repository **Settings → Secrets and variables → Actions**.

| Path                    | Responsibility                                             |
| ----------------------- | ---------------------------------------------------------- |
| `android/app/src/main/` | WebView, native picker, Gallery and sharing                |
| `android/scripts/`      | APK packaging and verification                             |
| `src/core/`             | Models, geometry, layouts, timing and history              |
| `src/editor/`           | Pointer gestures and shared canvas renderer                |
| `src/services/`         | Media import, draft, MP4 encoding, audio mixing and export |
| `src/ui/`               | Editor panels, trim, playback and export controls          |
| `tests/`                | Layout, timeline, history and Gallery bridge tests         |

The bundled media dependencies and FFmpeg build information are listed in [third-party notices](public/media-licenses.txt)

## Moving projects between sites

On the web, open **Media → Projects → Save project backup** for each draft. The .folia file includes your media tray, soundtrack and editable layers. Keep it private. On the new site choose **Media → Projects → Import backup**. Each import creates a separate draft. Check the restored slides before clearing any browser data. Older .folia.zip files still open. Finished slide downloads cannot restore editable layers.

## Google Play bundle

Use Android SDK Platform 36, Build Tools 36.0.0, JDK 17 or 21, zip and unzip. Set `ANDROID_HOME` and point `BUNDLETOOL_JAR` to the absolute path of [bundletool-all 1.18.3](https://github.com/google/bundletool/releases/tag/1.18.3). From the repo root run:

```sh
npm ci
npm run check
npm run android:bundle
```

The script packages the same editor and native code as the APK and validates the bundle. When `FOLIA_KEYSTORE` and `FOLIA_STORE_PASSWORD` (and optional `FOLIA_KEY_ALIAS`) are set, it signs and verifies `android/build/Folia.aab`; otherwise it writes `android/build/Folia-unsigned.aab`. GitHub Actions (`Android build`) automatically builds both APK and AAB artifacts on pushes to `main` using the `FOLIA_KEYSTORE_BASE64`, `FOLIA_STORE_PASSWORD`, and optional `FOLIA_KEY_ALIAS` secrets.

To sign an unsigned bundle manually with a pre-existing key named `upload`:

```sh
jarsigner -keystore "$HOME/.android/folia-play-upload.p12" \
  -signedjar android/build/Folia-release.aab android/build/Folia-unsigned.aab upload
jarsigner -verify android/build/Folia-release.aab
```

Keep the upload key outside the checkout and back it up securely. Never use the local APK development key for Play. Increment the manifest version code for each new upload. The offline policy in Media comes from `public/privacy.html`. Include that file in Pages deployments and check the public link before submission.

## Editor navigation

Use the arrows beside the slide position to step through the carousel, or open the slide timeline from the slide count. On portrait phones, use the chevron next to the panel title to expand or collapse it. **Media** contains the media tray, music and project actions. Find opacity, flipping, visibility and locking for photos under **Edit → Layers**.

Run `npm run build` followed by `npm run test:ui` to exercise the production editor in Chrome. Set `CHROME_PATH` to use a local Chromium executable. CI runs these checks on Node 24 at four viewport sizes.

## Cloudflare deployment

Connect this repository to Workers Builds as `folia-studio` with production branch `main`, Node 24, build command `npm run check` and deploy command `npx wrangler deploy`. Only `dist` is served. Verify the root, `/privacy.html`, media import and a slide download before setting VITE_EDITOR_URL in folia-landing.

Keep GitHub Pages accessible while people transfer projects. Browser drafts are scoped to the original site. Switching the landing page link back restores the previous entry point, but does not move drafts between sites.
