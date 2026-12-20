# Folia

A browser-based collage editor for seamless Instagram carousels. Drag photos across slide boundaries, align them with snap guides, then export numbered JPEGs or a ZIP. No API keys or backend required.

## Run locally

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

| Path            | Responsibility                                               |
| --------------- | ------------------------------------------------------------ |
| `src/core/`     | Project types, layouts, alignment math and undo history      |
| `src/editor/`   | Editing actions, pointer gestures and shared canvas renderer |
| `src/services/` | Image decoding, IndexedDB draft and JPEG/ZIP export          |
| `src/ui/`       | Tool panels, imports, inspector and dialogs                  |
| `src/styles/`   | Editor styles and mobile layout                              |
| `public/`       | Logo and generated sample photos                             |
| `tests/`        | Geometry, layout, history and export tests                   |

## Storage and limits

Folia keeps one draft and its photo tray in this browser's IndexedDB. **Start blank** keeps the tray. **Clear local project** removes imported photos and resets the draft. Export before clearing browser data.

The editor supports up to 20 slides at 1080 px wide. Imported photos are resized to at most 2560 px on the long side. A panorama spanning many slides may look soft. Posting is manual.
