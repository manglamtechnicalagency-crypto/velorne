<h1 align="center">VÉLORNE</h1>
<p align="center"><strong>Collection N° 01 — An interactive couture runway.</strong></p>
<p align="center">Next.js · React Three Fiber · Three.js · GSAP · TypeScript</p>

<p align="center">
  <img src="public/stills/sable.webp" alt="The Sable Dress" width="22%">
  <img src="public/stills/roselle.webp" alt="The featured Roselle Set" width="30%">
  <img src="public/stills/ivoire.webp" alt="The Ivoire Mini" width="22%">
</p>

---

## Project overview

Vélorne is a fashion retail experience concept by [Manglam Technical Agency](https://manglamtechnicalagency.com/). It replaces a conventional product grid with an editorial three-dimensional runway: visitors move between five couture looks, rotate the featured model, inspect fabric and garment construction through a cinematic product film, and explore the collection through familiar shopping controls.

The experience combines original project garment meshes, procedural movement and a restrained studio aesthetic. It is an interactive portfolio demonstration, not an operational fashion merchant or connected checkout system.

## Key experiences

| Feature | Implementation |
| --- | --- |
| Interactive runway | Five looks arranged in a depth-based lineup, animated entrances and a responsive camera. |
| 3D garment inspection | Drag or use keyboard controls to rotate the model, advance close-ups and reset the view. |
| Editorial product film | Introduction, four garment-detail chapters and a closing pullback, with playback controls. |
| Procedural animation | Footstep planning, inverse-kinematics leg solving, pivot turns and spring-driven fabric details. |
| Product discovery | Collection drawer, featured Roselle look, product details, composition, fit and size guide. |
| Shopping interactions | XS–XL size selection, saved looks, grouped bag items, quantity controls and local demo checkout. |
| Accessibility and fallback | Reduced-motion behavior, keyboard navigation and static WebP views when WebGL 2 is unavailable. |

## Collection N° 01

| Look | Colour | Fabric | Demo price |
| --- | --- | --- | ---: |
| The Nuit Gown | Ink black | Silk crêpe | $510 |
| The Sable Dress | Champagne | Silk / viscose | $345 |
| The Roselle Set | Porcelain / Mist blue | Silk / cotton | $425 |
| The Ivoire Mini | Warm ivory | Linen / cotton | $310 |
| The Terre Dress | Burnt umber | Silk satin | $385 |

Product information, prices, sizes and story chapters are defined in [`components/catalog.ts`](components/catalog.ts). The example catalogue and measurements are illustrative.

## Technology and rendering

| Layer | Technology |
| --- | --- |
| Application | Next.js 16.5, React 19, App Router |
| Language | TypeScript |
| 3D | Three.js, React Three Fiber, Drei, local binary glTF (GLB) |
| Motion | GSAP, procedural gait and skeletal rigging |
| Design | Tailwind CSS 4, custom CSS, locally served Bodoni Moda, DM Sans and Barlow Condensed |
| Assets | Project-generated garment meshes, browser-rendered WebP stills, meshoptimizer |
| QA | Playwright |
| Hosting | Static export, Vercel configuration and compatible static hosting |

The renderer loads locally stored GLBs, binds meshes to a skeletal rig and animates pose, camera and contact shadows. It renders on demand and caps pixel density. Material patterns are generated through deterministic drawing commands. Garment motion is an approximation using damped springs, wave ripples and hinged skirt panels, not motion capture or a full cloth collision simulation.

Minor fabric or body intersections may appear at certain angles. Hardware-accelerated WebGL is recommended for the film; software rendering can drop frames.

## Run locally

Node.js 22.12 or newer and npm are required. The six GLBs, five stills and font dependencies ship with the repository, so no external model host, API keys or Python asset build is required for normal use.

```bash
git clone https://github.com/manglamtechnicalagency-crypto/velorne.git
cd velorne
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). On Windows, use `npm.cmd` if PowerShell restricts npm scripts.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Run the local development server. |
| `npm run typecheck` | Check TypeScript. |
| `npm run build` | Produce the static site in `out/`. |
| `npm test` | Run Playwright tests. |

The current Next.js configuration uses `output: "export"`. Preview the production export with a static HTTP server rather than relying on `next start`:

```bash
npm run build
npx --yes serve out -l 4173
```

## Interaction guide

- Switch looks using neighboring models, arrows, collection marks or the Collection drawer. The wordmark returns to the featured Roselle set.
- Drag across the central figure to rotate. With keyboard focus on the model, use Left/Right to rotate, Home to reset and Enter to start the film.
- Use Explore look for the introduction, four detail chapters and pullback. Pause, resume, step through, replay or exit using Escape.
- On desktop, open **?** for shortcuts. Away from the model, Left/Right switches looks; Enter starts the film; Space pauses/resumes; R resets rotation; C toggles Collection; B toggles the bag. Escape closes the active overlay or film.
- Open product information for composition, fit, size chart and saving. Hearts save individual looks; the top heart opens Saved.
- Select a size before adding to the bag, or choose a size from Add to bag. Bag quantities and saved looks persist in the current browser when local storage is available.
- Reduced motion provides immediate changes and manual detail exploration. Without WebGL 2, the same collection is presented through still renders; rotation is unavailable in this mode.

### Demo checkout

Checkout validates example details locally and clears the demo bag. It does not send form data, charge cards, reserve stock or create an actual fulfillment order. A production store requires an authorized commerce backend, verified prices and inventory, checkout integration, privacy controls and order management.

## Repository structure

```text
velorne/
├── app/
│   ├── page.tsx            # Selection, story timing, controls and purchase strip
│   ├── layout.tsx          # Root layout, fonts and metadata
│   └── globals.css        # Editorial theme and responsive styling
├── components/
│   ├── Viewer.tsx          # Client renderer, gestures and recovery
│   ├── Runway.tsx          # GLB lineup, camera, pose and studio lighting
│   ├── gait.ts             # Footsteps, heel/toe rotation and weight transfer
│   ├── rig.ts              # Skeleton binding, leg solver and secondary motion
│   ├── materials.ts        # Weave, lace and procedural rose pattern
│   ├── catalog.ts          # Looks, sizes, prices and story chapters
│   └── ShoppingPanel.tsx   # Collection, saved looks, bag and checkout UI
├── public/
│   ├── models/             # Base form + five fitted garment GLBs
│   ├── stills/             # Five rendered fallback views
│   └── licenses/           # Font and icon notices
├── tools/                 # Optional mesh and still generators
├── tests/e2e/              # Motion and shopping tests
├── ASSETS.md               # Provenance and regeneration instructions
├── next.config.ts
└── vercel.json
```

## Quality assurance

```bash
npm run typecheck
npx playwright install chromium
npm test
```

The Playwright suite starts or reuses the development server at 127.0.0.1:3000. Set `BASE_URL` to test an existing server, including the static production preview.

The tests cover the 3D lineup and film, gait and cloth sampling in both travel directions and stride lengths, mobile reduced motion, saved looks, shopping bag, local checkout and the no-WebGL path. Before releasing, check visual continuity, touch interaction and real-device GPU performance. Passing software-rendered tests does not guarantee identical frame rates on every device.

## Deployment

The app is configured for static export.

1. Set `NEXT_PUBLIC_SITE_URL` to the intended production origin.
2. Run `npm ci`, `npm run typecheck`, `npm test` and `npm run build`.
3. Deploy the generated `out/` directory. Vercel uses the included `vercel.json`; compatible static hosts can serve the same output.
4. Review an isolated preview for the 3D models, WebGL fallback, responsive interaction, metadata and shopping flow before promoting.

## Design reference and interpretation

The project interprets a short 720 × 1280 monitor recording (271 frames at 30 fps) through a locally constructed runway, garment geometry, materials and motion. The original timing was adapted for legible, user-controlled browsing rather than reproduced frame for frame. The central Roselle set opens by default; the carousel waits for interaction. Four-step entrances take approximately 1.92 seconds, and individual detail chapters allow about four seconds of reading time. The film uses procedural pivot-walks, camera movement and secondary garment motion.

No source frame, third-party fashion photograph, video, audio or external environment map is embedded in the project. See [ASSETS.md](ASSETS.md) for the complete asset provenance, MakeHuman CC0 base assets, local garment generation and font/icon licenses.

## Developed by

**Manglam Technical Agency**

[Agency website](https://manglamtechnicalagency.com/) · [Asset sources and regeneration](ASSETS.md)
