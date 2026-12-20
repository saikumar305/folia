# Folia

An offline Android app and web editor for seamless Instagram carousels. Drag photos across slide boundaries, align them with snap guides, then export numbered JPEGs or a ZIP. No API keys or backend required.

## Android

Folia packages the editor inside an Android WebView. The APK runs offline on Android 10 or newer with an up-to-date Android System WebView. It has no internet or broad storage permission.

1. Open **Photos → Add photos** and select images from the system picker.
2. Try **Layouts → Postcards** with six photos. Tap a layer before dragging it.
3. Choose **Export → Save to Gallery**. Look in **Pictures/Folia** for numbered JPEGs.
4. Tap **Share saved photos** to open the Android share sheet, or select the numbered slides in Instagram.

The app keeps one draft in its own local storage, separate from the browser. Uninstalling clears the app draft. Exported JPEGs stay in Pictures.

### Build an APK

Use a JDK (17 or 21), Android SDK Platform 35, Build Tools 35.0.0, Bash, zip and Node.js. Set `ANDROID_HOME` to the SDK directory.

```sh
npm ci
npm run android
```

The script builds and verifies `android/build/Folia.apk`. It generates a local development key at `~/.android/folia-local.p12` on first use. Keep the same signing key for updates. To supply your own single-key keystore, set `FOLIA_KEYSTORE` and `FOLIA_STORE_PASSWORD` in your environment. Never commit signing keys.

## Web development

Use Node.js 22.18+ or 24 LTS and npm.

```sh
npm ci
npm run dev
```

`npm run check` checks formatting, runs the tests, type-checks the project and builds the static app in `dist/`. Use `npm run preview` to serve that build.

## Make a carousel

1. Choose **Photos → Add photos**. Importing into the untouched demo starts a new carousel. To keep the demo layout, select a photo and choose **Edit → Replace photo**.
2. Pick **Layouts → Postcards** for six photos, or set the slide count and use **Panorama** for a single wide photo. Layouts replace the canvas using photos from the tray.
3. Drag a photo to move it. On touchscreens, tap to select first. Use the hand tool to pan, the corner handle to resize, or **Edit** to adjust crop, rotation and position.
4. Check **Preview**, then **Export**. Select the numbered files in order in Instagram. Device sharing appears on supported browsers.

Arrow keys nudge a selected layer by one pixel. Hold Shift for ten pixels or Alt while dragging to bypass snapping. Use Ctrl/Cmd+Z to undo and add Shift to redo.

## Project structure

| Path                    | Responsibility                                                          |
| ----------------------- | ----------------------------------------------------------------------- |
| `android/app/src/main/` | Android activity, bundled asset loader, photo picker and gallery export |
| `android/scripts/`      | Android packaging and signature verification                            |
| `src/core/`             | Project types, layouts, alignment math and undo history                 |
| `src/editor/`           | Editing actions, pointer gestures and shared canvas renderer            |
| `src/services/`         | Image decoding, IndexedDB draft and JPEG/ZIP export                     |
| `src/ui/`               | Tool panels, imports, inspector and dialogs                             |
| `src/styles/`           | Editor styles and mobile layout                                         |
| `public/`               | Logo and generated sample photos                                        |
| `tests/`                | Geometry, layout, history and export tests                              |

## Storage and limits

Folia keeps one draft and its photo tray in this browser's IndexedDB. **Start blank** keeps the tray. **Clear local project** removes imported photos and resets the draft. Export before clearing browser data.

The editor supports up to 20 slides at 1080 px wide. Imported photos are resized to at most 2560 px on the long side. A panorama spanning many slides may look soft. Posting is manual.
