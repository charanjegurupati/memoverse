# A Journey Through Your Life — Luxury 3D Birthday Memory Museum

An immersive, private luxury 3D art gallery built with vanilla Three.js and Vite, designed as a birthday tribute for a best friend.

## Features

- **Grand Entrance Hall**: Ivory Venetian plaster walls, polished Calacatta cream & gold marble floors, classical fluted pillars, tiered crystal chandelier, drifting golden dust motes, and a live 3D welcome screen displaying *"A Journey Through Your Life"*.
- **Dynamic Chronological Life Gallery**: Automatically organizes photos into non-empty life stages (*Childhood Memories*, *School Days*, *Teenage Years*, *Growing Up*, *College Life*, *Recent Memories*, *The Person You Are Today*), sorted strictly by explicit year/age/order (never guessed). Scales room sizes dynamically and splits large sections into connected sub-rooms.
- **Interactive Enlarged Lightbox**: Approach and aim at any framed photograph (`Click` or press `E`) to open a framed enlarged view with caption, year, age, section, story, and Prev/Next arrows.
- **Special "Our Personal Memories" Room**: A distinct, cozy, golden-lit friendship sanctuary at the far end featuring dark walnut herringbone parquet flooring, amber silk walls, woven rug, fairy string light garlands, ornate double-gold frames, and editable friendship caption plaques.
- **Emotional Finale Display**: A monumental illuminated golden wall at the far end of the friendship room displaying your message, highlighted sentence (*"Our bond stays until our last breath."*), and birthday greeting (*"Happy Birthday, My Friend ❤️"*), all editable by the curator.
- **Administrator-Protected Photo Manager**: Discreet `🔒 Manage Photos` button requiring administrator sign-in before revealing upload, drag-and-drop, replace, edit, reorder, preview, and remove (with confirmation) controls.
- **Dual-Mode Persistence**: Works out of the box locally with **IndexedDB**, and upgrades automatically to shared multi-device **Vercel Blob** storage with HttpOnly HMAC-signed admin cookies when deployed to Vercel.
- **Optional Background Music**: Disabled by default until started by the visitor, with smooth fade-in, sequential looping (`public/personal-museum-bg-songs/`), volume slider, and in-tour **`M`** shortcut.
- **Performance & Memory Safety**: Distance-based lazy photo texture loading, capped real spotlights, `PCFSoftShadowMap` shadows, Three.js vendor chunk splitting, and complete GPU texture/material disposal on rebuild.

## Controls

| Key | Action |
|-----|--------|
| `W` `A` `S` `D` / Arrow Keys | Walk around |
| `Shift` | Walk slightly faster |
| `Mouse` | Look around |
| `Click` / `E` | Inspect aimed photograph |
| `M` | Toggle background music |
| `ESC` | Close lightbox / Pause tour |

## Local Development

```bash
npm install
npm run dev
```

1. Open the local Vite URL in your browser.
2. Click **`🔒 Manage Photos`** and create a local curator passcode (4+ chars) to add/edit photos and messages locally.
3. Click **`Begin the Journey`** to explore the museum.

## Deploying to Vercel with Shared Persistent Storage

Local IndexedDB storage only lives inside one browser. To share uploaded photos across every visitor and device on Vercel:

1. Install the Vercel Blob SDK inside `personal-museum`:
   ```bash
   npm install @vercel/blob
   ```
2. Push this project to GitHub and import it into [Vercel](https://vercel.com/).
3. In your Vercel project → **Storage**, attach a **Vercel Blob** store (this automatically adds `BLOB_READ_WRITE_TOKEN`).
4. In **Settings → Environment Variables**, add:
   - `ADMIN_PASSWORD` — strong password for signing in to **Manage Photos**
   - `ADMIN_SESSION_SECRET` *(optional)* — long random secret for signing session cookies
5. Redeploy. The app automatically detects `/api/health` and switches to **Cloud Storage · Shared** mode.

See [.env.example](.env.example) for reference.

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start Vite dev server |
| `npm run build` | Production build to `dist/` |
| `npm run preview` | Preview production build |
| `npm test` | Run Vitest unit tests |

## License

MIT
