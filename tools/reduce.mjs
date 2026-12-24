import { MeshoptSimplifier } from "meshoptimizer";
import { readFileSync, writeFileSync } from "node:fs";
await MeshoptSimplifier.ready;
const data = readFileSync(".work/surface.bin");
const n = data.readUInt32LE(0);
const v = new Float32Array(data.buffer, data.byteOffset + 4, n * 3);
const f = new Uint32Array(
  data.buffer,
  data.byteOffset + 4 + n * 12,
  (data.byteLength - 4 - n * 12) / 4,
);
const target = Math.floor((f.length * Number(process.argv[2])) / 3) * 3;
const [reduced] = MeshoptSimplifier.simplify(f, v, 3, target, 0.012);
writeFileSync(
  ".work/reduced.bin",
  Buffer.from(reduced.buffer, reduced.byteOffset, reduced.byteLength),
);
