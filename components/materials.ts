import * as T from "three";

const TEX = 1024;

function makeRng(seedStart: number) {
  let seed = seedStart;
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  colorSpace: T.ColorSpace,
) {
  const map = new T.CanvasTexture(canvas);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.colorSpace = colorSpace;
  map.flipY = false;
  map.generateMipmaps = true;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.anisotropy = Math.max(1, Math.min(16, anisotropy));
  map.needsUpdate = true;
  return map;
}

// High-resolution procedural weave, rose print, and lace with paired bump maps.
function textile(print: boolean, lace: boolean, anisotropy: number) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = TEX;
  const c = canvas.getContext("2d")!;

  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = bumpCanvas.height = TEX;
  const b = bumpCanvas.getContext("2d")!;

  c.fillStyle = lace ? "#e8e2d6" : "#fffefa";
  c.fillRect(0, 0, TEX, TEX);

  b.fillStyle = "#808080";
  b.fillRect(0, 0, TEX, TEX);

  const rand = makeRng(54);

  // Fine organic warp/weft thread structure (replaces harsh XOR pixel noise).
  const step = lace ? 8 : 4;
  c.save();
  b.save();
  for (let y = 0; y < TEX; y += step) {
    const shade = (rand() - 0.5) * 7;
    c.fillStyle =
      shade > 0
        ? `rgba(255,253,248,${(shade / 255).toFixed(3)})`
        : `rgba(110,102,90,${(-shade / 255).toFixed(3)})`;
    c.fillRect(0, y, TEX, step * 0.45);
    const bv = Math.round(128 + shade * 4);
    b.fillStyle = `rgb(${bv},${bv},${bv})`;
    b.fillRect(0, y, TEX, step * 0.5);
  }
  for (let x = 0; x < TEX; x += step) {
    const shade = (rand() - 0.5) * 6;
    c.fillStyle =
      shade > 0
        ? `rgba(255,253,248,${(shade / 255).toFixed(3)})`
        : `rgba(110,102,90,${(-shade / 255).toFixed(3)})`;
    c.fillRect(x, 0, step * 0.42, TEX);
    const bv = Math.round(128 + shade * 3.5);
    b.fillStyle = `rgba(${bv},${bv},${bv},0.55)`;
    b.fillRect(x, 0, step * 0.46, TEX);
  }
  c.restore();
  b.restore();

  if (print) {
    for (let i = 0; i < 5; i++) {
      for (let j = 0; j < 5; j++) {
        const tx = 102 + 204 * i + (rand() * 44 - 22);
        const ty = 102 + 204 * j + (rand() * 44 - 22);
        const rot = rand() * Math.PI * 2;
        const sx = 0.58 + rand() * 0.48;
        const sy = 0.64 + rand() * 0.42;

        c.save();
        c.translate(tx, ty);
        c.rotate(rot);
        c.scale(sx, sy);

        // Botanical stem & secondary twig.
        c.lineCap = "round";
        c.lineWidth = 3.2;
        c.strokeStyle = "#6c786a";
        c.beginPath();
        c.moveTo(0, 60);
        c.quadraticCurveTo(18, 8, -4, -26);
        c.moveTo(8, 20);
        c.quadraticCurveTo(-12, 8, -28, -4);
        c.moveTo(2, 34);
        c.quadraticCurveTo(22, 22, 34, 6);
        c.stroke();

        // Engraved leaves with center vein.
        const leaves: [number, number, number, number, number][] = [
          [-12, 6, -0.9, 7.5, 19],
          [24, 0, 0.85, 7, 18],
          [-2, 32, -0.8, 7.2, 18],
          [16, 42, 0.77, 6.5, 16],
          [-26, -4, -1.25, 5.5, 13],
        ];
        for (const [x, y, a, rx, ry] of leaves) {
          c.save();
          c.translate(x, y);
          c.rotate(a);
          const lg = c.createLinearGradient(-rx, -ry, rx, ry);
          lg.addColorStop(0, "#6d7668");
          lg.addColorStop(0.5, "#879081");
          lg.addColorStop(1, "#5d675b");
          c.fillStyle = lg;
          c.beginPath();
          c.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
          c.fill();
          c.strokeStyle = "rgba(65,73,62,0.55)";
          c.lineWidth = 1.2;
          c.beginPath();
          c.moveTo(0, -ry * 0.78);
          c.lineTo(0, ry * 0.82);
          c.stroke();
          c.restore();
        }

        // Layered rose bloom with crisp tonal depth.
        const petalColors = [
          "#9c625b",
          "#c99286",
          "#8f5953",
          "#dcb0a6",
          "#b67b72",
        ];
        for (let k = 0; k < 18; k++) {
          const angle = k * 2.39996;
          const dist = 24 - 1.25 * k;
          const rx = Math.max(3.5, 14.5 - 0.56 * k);
          const ry = Math.max(2.6, 10.2 - 0.4 * k);
          const px = Math.cos(angle) * dist;
          const py = -28 + Math.sin(angle) * dist;

          c.save();
          c.translate(px, py);
          c.rotate(angle + Math.PI / 2);
          c.fillStyle = petalColors[k % petalColors.length];
          c.beginPath();
          c.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
          c.fill();
          c.strokeStyle = "rgba(110,60,55,0.22)";
          c.lineWidth = 1;
          c.stroke();
          c.restore();

          // Subtle raised ink feel in bump map.
          b.save();
          b.translate(tx, ty);
          b.rotate(rot);
          b.scale(sx, sy);
          b.translate(px, py);
          b.rotate(angle + Math.PI / 2);
          b.fillStyle = `rgba(175,175,175,${(0.28 + k * 0.012).toFixed(2)})`;
          b.beginPath();
          b.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
          b.fill();
          b.restore();
        }

        // Soft warm rosebud highlight at center.
        c.fillStyle = "#e8c4ba";
        c.beginPath();
        c.arc(0, -28, 3.2, 0, Math.PI * 2);
        c.fill();

        c.restore();
      }
    }
  }

  if (lace) {
    // Raised cord rim around each eyelet for sharp close-up silhouette.
    c.strokeStyle = "#f7f3ea";
    c.lineWidth = 4;
    b.strokeStyle = "#d8d8d8";
    b.lineWidth = 5;
    for (let x = 0; x <= TEX; x += 32) {
      for (let y = 0; y <= TEX; y += 32) {
        const ox = x + 16 * ((y / 32) % 2);
        c.beginPath();
        c.ellipse(ox, y, 8.6, 12.2, 0, 0, Math.PI * 2);
        c.stroke();

        b.beginPath();
        b.ellipse(ox, y, 9.2, 12.8, 0, 0, Math.PI * 2);
        b.stroke();

        // Delicate connecting thread bars between eyelets.
        c.strokeStyle = "rgba(244,238,228,0.85)";
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(ox + 9, y);
        c.lineTo(ox + 23, y);
        c.stroke();
        c.strokeStyle = "#f7f3ea";
        c.lineWidth = 4;
      }
    }

    // Punch clean high-resolution eyelets.
    c.globalCompositeOperation = "destination-out";
    for (let x = 0; x <= TEX; x += 32) {
      for (let y = 0; y <= TEX; y += 32) {
        const ox = x + 16 * ((y / 32) % 2);
        c.beginPath();
        c.ellipse(ox, y, 7.6, 11.2, 0, 0, Math.PI * 2);
        c.fill();
      }
    }
    c.globalCompositeOperation = "source-over";
  }

  // Gentle organic cotton/silk slub micro-variation.
  const pixels = c.getImageData(0, 0, TEX, TEX);
  const data = pixels.data;
  for (let i = 0; i < data.length; i += 4) {
    const delta = (rand() - 0.5) * 9;
    data[i] = Math.min(255, Math.max(0, data[i] + delta));
    data[i + 1] = Math.min(255, Math.max(0, data[i + 1] + delta));
    data[i + 2] = Math.min(255, Math.max(0, data[i + 2] + delta));
  }
  c.putImageData(pixels, 0, 0);

  return {
    map: finalizeTexture(canvas, anisotropy, T.SRGBColorSpace),
    bump: finalizeTexture(bumpCanvas, anisotropy, T.NoColorSpace),
  };
}

export function atelier(maxAnisotropy = 8) {
  const weave = textile(false, false, maxAnisotropy);
  const rose = textile(true, false, maxAnisotropy);
  const lace = textile(false, true, maxAnisotropy);
  const palette: Record<string, T.MeshStandardMaterial> = {};

  const finish = (
    name: string,
    color: string,
    roughness: number,
    metalness: number,
    tex?: { map: T.Texture; bump: T.Texture },
    extra: Partial<T.MeshPhysicalMaterialParameters> = {},
  ) => {
    const isLace = tex === lace;
    palette[name] = new T.MeshPhysicalMaterial({
      color,
      roughness,
      metalness,
      map: tex ? tex.map : null,
      bumpMap: tex ? tex.bump : null,
      bumpScale: tex ? (isLace ? 0.018 : 0.012) : 0,
      vertexColors: true,
      side: tex ? T.DoubleSide : T.FrontSide,
      alphaTest: isLace ? 0.34 : 0,
      envMapIntensity: tex ? 0.62 : 1.18,
      ...extra,
    });
  };

  finish("resin", "#282629", 0.22, 0.44, undefined, {
    clearcoat: 0.65,
    clearcoatRoughness: 0.18,
  });
  finish("patent", "#111012", 0.15, 0.38, undefined, {
    clearcoat: 0.92,
    clearcoatRoughness: 0.08,
  });
  finish("pearl", "#ffefdc", 0.2, 0.2, undefined, {
    clearcoat: 0.6,
    clearcoatRoughness: 0.12,
    iridescence: 0.28,
    iridescenceIOR: 1.35,
  });
  finish("thread", "#694e3f", 0.54, 0, undefined, {
    sheen: 0.25,
    sheenRoughness: 0.7,
  });
  finish("gold", "#d4a664", 0.18, 0.88, undefined, {
    envMapIntensity: 1.35,
  });
  finish("print", "#fffcf8", 0.82, 0, rose, {
    sheen: 0.55,
    sheenRoughness: 0.62,
    sheenColor: new T.Color("#fff6ee"),
  });
  finish("lace", "#fffdf9", 0.72, 0, lace, {
    sheen: 0.45,
    sheenRoughness: 0.72,
    sheenColor: new T.Color("#fffaf2"),
  });
  finish("mist", "#abbfd2", 0.58, 0.03, weave, {
    sheen: 0.38,
    sheenRoughness: 0.5,
    sheenColor: new T.Color("#dce7f2"),
  });
  finish("cream", "#f7ecdc", 0.72, 0, weave, {
    sheen: 0.32,
    sheenRoughness: 0.78,
    sheenColor: new T.Color("#fff8ee"),
  });
  finish("sand", "#ddbb99", 0.5, 0.08, weave, {
    sheen: 0.62,
    sheenRoughness: 0.4,
    sheenColor: new T.Color("#f8e6ce"),
  });
  finish("umber", "#704034", 0.38, 0.14, weave, {
    sheen: 0.75,
    sheenRoughness: 0.3,
    sheenColor: new T.Color("#c98263"),
    clearcoat: 0.14,
    clearcoatRoughness: 0.38,
  });
  finish("ink", "#252429", 0.5, 0.08, weave, {
    sheen: 0.5,
    sheenRoughness: 0.52,
    sheenColor: new T.Color("#484852"),
  });

  return {
    palette,
    dispose() {
      Object.values(palette).forEach((m) => m.dispose());
      [weave, rose, lace].forEach(({ map, bump }) => {
        map.dispose();
        bump.dispose();
      });
    },
  };
}

export function contactMap() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const c = canvas.getContext("2d")!;
  c.scale(2, 1);
  const gradient = c.createRadialGradient(128, 128, 0, 128, 128, 128);
  for (const [offset, value] of [
    [0, 0.38],
    [0.18, 0.28],
    [0.38, 0.16],
    [0.62, 0.06],
    [0.82, 0.018],
    [1, 0],
  ])
    gradient.addColorStop(offset, `rgba(42,34,28,${value})`);
  c.fillStyle = gradient;
  c.fillRect(0, 0, 256, 256);
  const tex = new T.CanvasTexture(canvas);
  tex.minFilter = T.LinearFilter;
  tex.magFilter = T.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}
