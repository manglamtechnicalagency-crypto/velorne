# Vélorne

A single-page editorial fashion store built with Next.js App Router, TypeScript, Tailwind CSS, React Three Fiber, Drei, Three.js and GSAP.

## Start locally

Use Node.js 22.12 or newer and npm. The six GLBs, fallback renders, and font dependencies ship with the project. No API keys, asset builds, Python environment or external model host are needed to run the store.

```powershell
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). On a Windows system where PowerShell restricts npm scripts, use `npm.cmd` in place of `npm`.

To run the production build, stop the development server first, then run these commands.

```powershell
npm run build
npm start
```

## Use the store

- Select a neighboring look, use the arrows, tap one of the five marks under the counter, or open Collection. The wordmark returns to the featured Roselle set.
- Drag across the central figure to rotate. The rotation hint also turns the model by a quarter turn. With keyboard focus on the model, use left and right to rotate, Home to reset, and Enter to start the film.
- Select Explore look to see the introduction, four close-ups and the pullback. Pause, resume, step through the details, replay, or close with Escape. The on-screen arrows step between details during the film.
- On desktop, open **?** for shortcuts. Away from the model, the arrow keys switch looks. Enter starts the film, Space pauses or resumes, and R resets rotation. C toggles Collection and B toggles the bag. Escape closes the active overlay or exits the film. Form fields keep their native keyboard controls.
- Select the product name for composition, fit, size chart, and saving. Hearts in Collection save individual looks. The top heart opens Saved.
- Select a size before adding, or use Add to bag to choose a size and add it in one step. The bag groups items by look and size. Quantities and saved looks persist in this browser when local storage is available.
- With reduced motion, changes are immediate and the story starts on the first close-up in manual mode. Without WebGL 2, the store uses still renders from the same collection. Rotation is available in 3D only.

The brand, prices in USD, materials, size measurements and catalog are illustrative. Checkout validates example details locally and clears the demo bag. It does not transmit the form, charge a card, reserve inventory, or create a fulfillment order.

## Verify

```powershell
npm run typecheck
npx playwright install chromium
npm test
```

The Playwright suite starts or reuses a server at 127.0.0.1 on port 3000. Set the BASE_URL environment variable to run against an existing server on another port. It covers the 3D lineup and film, mobile reduced motion, saved looks, the bag, demo checkout and the no-WebGL path. A hardware-accelerated browser is recommended for viewing the film. Software WebGL can drop frames.

## Project guide

- `app/page.tsx` coordinates selection, keyboard shortcuts, story timing and the purchase strip.
- `components/Viewer.tsx` loads the renderer on the client and handles gestures, loading and recovery.
- `components/Runway.tsx` loads local glTF meshes, positions the lineup in depth, animates the camera and pose, and draws the studio lights and contact shadows. It uses on-demand rendering and caps pixel density.
- `components/gait.ts` plans alternating footprints, heel and toe rotation, weight transfer, and head turns. Positions are in decimetres. The direction of travel determines which foot leads.
- `components/rig.ts` binds the existing meshes to a Three.js skeleton at load time, solves leg reach and knee bending, and drives secondary motion on sleeve cuffs and ten skirt panels. The gait and cloth tests in `tests/e2e/motion.spec.ts` sample both travel directions and both stride lengths.
- `components/materials.ts` creates the weave, lace and rose repeat from deterministic drawing commands.
- `components/catalog.ts` and `components/ShoppingPanel.tsx` contain the products and shopping UI.
- `tools` contains the optional mesh and preview generators. See [ASSETS.md](ASSETS.md).

## Reference and interpretation

The matching 720 × 1280 monitor recording contains 271 frames at 30 fps. The following frame numbers are zero-based and approximate the cuts. Monitor perspective and a quick edit make the tiny navigation text, prices and exact easing difficult to read.

| Frames | Observed on the monitor |
| --- | --- |
| 0–35 | White lineup with a central neutral dress, pale neighbors, a small wordmark and edge controls |
| 36–69 | A side step and turn bring the printed blouse and blue-gray skirt forward |
| 70–91 | A short pale dress comes forward before the edit into the product story |
| 92–105 | Oversized type behind the figure, then a turn with the purchase controls below |
| 106–143 | Copy on the left and a push toward the neckline and sleeves |
| 144–175 | A pass across the printed bodice with the headline on the right |
| 176–215 | The view travels down to the button placket with text at left |
| 216–242 | A lower close-up of the flutes with text at right |
| 243–270 | Pullback and turn to the complete look |

The store opens on the blue-gray skirt. The carousel waits for interaction. Each detail has about four seconds of reading time, which is longer than the edited reference. Switching looks plays a four-step, 1.92-second entrance with a back-three-quarter exit turn and wing shifts. The staging combines the camera move and carousel shift with a walk across the final part of the runway. The gait uses procedural inverse kinematics and pivot-walks during the film. Fabric motion uses material-tuned damped springs, gentle centrifugal flare, wave ripples, and hinged skirt panels. These approximate the observed movement without motion capture or a full cloth collision simulation. Garment cuts, print, poses and lighting are reconstructions. Minor fold or body intersections can be visible from some angles. The room, recording overlays, original branding and video are excluded.

