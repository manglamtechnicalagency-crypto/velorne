# Assets and regeneration

## Sources

- The cast in `public/models/form.glb` adapts the MakeHuman Community [base mesh](https://github.com/makehumancommunity/makehuman/blob/master/makehuman/data/3dobjs/base.obj) and [adult female shape target](https://github.com/makehumancommunity/makehuman/blob/master/makehuman/data/targets/macrodetails/caucasian-female-young.target). Both are CC0 core assets under the [MakeHuman asset license](https://www.makehumancommunity.org/about/license.html). The generator reads the asset files only. Changes include shape, pose, proportions, smoothing, simplification, heels, eyes, earrings, and surface finish.
- The five garment GLBs, including the pleats, sleeve gathering, trims, buttons, belts and stitch details, were constructed for this project in `tools/couture.py` using the indexed surface writer in `tools/mesh.py`. The procedural rose motif, weave, studio lighting and contact maps are local. No source frame, third-party fashion photograph, video, audio, or external environment map is embedded.
- `public/stills/*.webp` contains browser renders of the fitted 3D looks used for shopping panels and WebGL fallback.
- DM Sans, Bodoni Moda and Barlow Condensed are served locally via Fontsource. Their SIL Open Font License notices are included in [public/licenses](public/licenses). Lucide icons use the [included license](public/licenses/lucide.txt). Other icons are inline paths made for the interface.

## Optional rebuild

After installing npm dependencies, use Python 3.11 with NumPy and SciPy to regenerate the meshes. The first step fetches the two CC0 data files from MakeHuman's public GitHub repository if absent from the local work cache. The included GLBs are ready to use without a network connection.

```powershell
python -m pip install numpy scipy
python tools/model.py
python tools/couture.py
```

Each generator invokes the local meshoptimizer package with Node.js to reduce triangle counts before writing binary glTF. Run them sequentially as they share scratch files.

To refresh the stills, start the site on port 3000 and run the following in a second terminal.

```powershell
npx playwright install chromium
node tools/stills.mjs
```

The still generator uses Chromium's WebGL renderer, reduced motion, and a fixed viewport. It writes the five thumbnails using Sharp.

