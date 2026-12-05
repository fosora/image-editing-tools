# Image Editing Tools

Image Editing Tools is a collection of browser-based image utilities. Images are processed locally in your browser and are not uploaded to a server.

## Available tools

- **Censorship Tool** — apply pixelated effects to selected image areas.
- **Motion Mask** — create motion-based masks and effects.
- **Background Remover** — remove image backgrounds with AI.
- **Image Ordering** — add multiple images, reorder them with drag and drop, and download them as numbered PNG files in a ZIP archive.

## Run locally

1. Install a current version of [Node.js](https://nodejs.org/).
2. From the project directory, run:

   ```bash
   npm start
   ```

3. Open [http://127.0.0.1:4173](http://127.0.0.1:4173) in your browser.

The local server uses no third-party dependencies. To use another port or host, set `PORT` and `HOST` before running the command:

```bash
PORT=3000 HOST=127.0.0.1 npm start
```

Do not open `motion-mask/index.html` directly from the filesystem. Motion Mask uses JavaScript modules, which browsers reliably load through a local HTTP server.

## Image Ordering

Open `image-ordering/index.html` from the home page. Add images using the file picker or drag-and-drop area, then drag the cards to set their order. Choose **Download all as ZIP** to export the images as `1.png`, `2.png`, and so on. Images are converted to PNG and remain on your device.
