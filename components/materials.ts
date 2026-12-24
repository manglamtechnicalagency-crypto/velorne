import * as T from "three";

// A repeat of tiny engraved roses. The tile and weave are local to the renderer.
function textile(print: boolean, lace: boolean) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const c = canvas.getContext("2d")!;
  c.fillStyle = lace ? "#e4dfd4" : "#fffefa";
  c.fillRect(0, 0, 512, 512);
  let seed = 54;
  function rand() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  if (print) {
    for (let i = 0; i < 5; i++)
      for (let j = 0; j < 5; j++) {
        c.save();
        c.translate(
          51 + 102 * i + rand() * 22 - 11,
          51 + 102 * j + rand() * 22 - 11,
        );
        c.rotate(rand() * Math.PI * 2);
        c.scale(0.55 + rand() * 0.55, 0.65 + rand() * 0.42);
        c.lineWidth = 2;
        c.strokeStyle = "#768074";
        c.beginPath();
        c.moveTo(0, 30);
        c.quadraticCurveTo(9, 4, -2, -13);
        c.moveTo(4, 10);
        c.lineTo(-14, -2);
        c.stroke();
        for (const [x, y, a] of [
          [-6, 3, -0.9],
          [12, 0, 0.85],
          [-1, 16, -0.8],
          [8, 21, 0.77],
        ]) {
          c.save();
          c.translate(x, y);
          c.rotate(a);
          c.fillStyle = "#81877b";
          c.beginPath();
          c.ellipse(0, 0, 3.5, 9, 0, 0, Math.PI * 2);
          c.fill();
          c.restore();
        }
        for (let k = 0; k < 13; k++) {
          const angle = k * 2.35;
          c.fillStyle = ["#a16a63", "#c69488", "#9a655e", "#d7a9a0"][k % 4];
          c.beginPath();
          c.ellipse(
            Math.cos(angle) * (11 - 0.75 * k),
            -14 + Math.sin(angle) * (11 - 0.75 * k),
            7 - 0.23 * k,
            5 - 0.19 * k,
            angle + 1.57,
            0,
            Math.PI * 2,
          );
          c.fill();
        }
        c.restore();
      }
  }
  if (lace) {
    c.globalCompositeOperation = "destination-out";
    for (let x = 0; x <= 512; x += 16)
      for (let y = 0; y <= 512; y += 16) {
        c.beginPath();
        c.ellipse(x + 8 * ((y / 16) % 2), y, 4, 6, 0, 0, 2 * Math.PI);
        c.fill();
      }
    c.globalCompositeOperation = "source-over";
  }
  const pixels = c.getImageData(0, 0, 512, 512);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const delta = (rand() - 0.56) * 26 - (((i >> 2) ^ (i >> 11)) & 1) * 6;
    for (let j = 0; j < 3; j++) pixels.data[i + j] += delta;
  }
  c.putImageData(pixels, 0, 0);
  const map = new T.CanvasTexture(canvas);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.colorSpace = T.SRGBColorSpace;
  map.flipY = false;
  map.anisotropy = 4;
  return map;
}

export function atelier() {
  const weave = textile(false, false),
    rose = textile(true, false),
    lace = textile(false, true);
  const palette: Record<string, T.MeshStandardMaterial> = {};
  const finish = (
    name: string,
    color: string,
    roughness: number,
    metalness: number,
    map?: T.Texture,
  ) => {
    palette[name] = new T.MeshStandardMaterial({
      color,
      roughness,
      metalness,
      map: map || null,
      vertexColors: true,
      side: map ? T.DoubleSide : T.FrontSide,
      alphaTest: map === lace ? 0.28 : 0,
      envMapIntensity: map ? 0.46 : 1.12,
      bumpMap: map || null,
      bumpScale: map ? 0.009 : 0,
    });
  };
  finish("resin", "#282629", 0.235, 0.47);
  finish("patent", "#111012", 0.19, 0.42);
  finish("pearl", "#ffefdc", 0.24, 0.21);
  finish("thread", "#694e3f", 0.57, 0);
  finish("gold", "#d2a462", 0.24, 0.79);
  finish("print", "#fffcf8", 0.86, 0, rose);
  finish("lace", "#fffdf9", 0.77, 0, lace);
  finish("mist", "#abbfd2", 0.65, 0.035, weave);
  finish("cream", "#f7ecdc", 0.76, 0, weave);
  finish("sand", "#ddbb99", 0.57, 0.09, weave);
  finish("umber", "#704034", 0.44, 0.14, weave);
  finish("ink", "#252429", 0.55, 0.1, weave);
  return {
    palette,
    dispose() {
      Object.values(palette).forEach((m) => m.dispose());
      [rose, weave, lace].forEach((t) => t.dispose());
    },
  };
}

export function contactMap() {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const c = canvas.getContext("2d")!;
  c.scale(2, 1);
  const gradient = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [offset, value] of [
    [0, 0.38],
    [0.22, 0.24],
    [0.5, 0.1],
    [0.77, 0.028],
    [1, 0],
  ])
    gradient.addColorStop(offset, "rgba(42,34,28," + value + ")");
  c.fillStyle = gradient;
  c.fillRect(0, 0, 128, 128);
  return new T.CanvasTexture(canvas);
}
