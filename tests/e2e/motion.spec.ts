import { test, expect } from "@playwright/test";
import * as T from "three";
import {
  ankle,
  planWalk,
  rest,
  sides,
  walkSeconds,
  yaw,
} from "../../components/gait";
import { makeRig } from "../../components/rig";
import { looks } from "../../components/catalog";
import { atelier } from "../../components/materials";

// A small skinned probe runs the production solver without a GPU or browser.
// The actual Three.js bind matrices are important here: checking the target
// points alone would miss a rotation applied twice at the joint.
function probe(id: string) {
  const mat = new T.MeshStandardMaterial();
  const stock = {
    palette: { resin: mat },
    dispose() {
      mat.dispose();
    },
  };
  const form = new T.Group();
  const g = new T.BufferGeometry();
  g.setAttribute(
    "position",
    new T.Float32BufferAttribute(
      [0.43, -8.6, -0.82, 0.46, -8.65, -0.81, 0.45, -8.64, -0.78],
      3,
    ),
  );
  g.setIndex([0, 1, 2]);
  const mesh = new T.Mesh(g, mat);
  mesh.name = "resin";
  form.add(mesh);
  const rig = makeRig(
    form,
    new T.Group(),
    stock as ReturnType<typeof atelier>,
    id,
  );
  const skin = rig.group.children[0] as T.SkinnedMesh;
  return {
    rig,
    skin,
    release() {
      rig.dispose();
      stock.dispose();
      g.dispose();
    },
  };
}
test("four steps keep one heel planted and return to each look’s resting pose", () => {
  const angles = [0.24, 0.05, -0.165, -0.54, 0.15];
  for (const [i, look] of looks.entries()) {
    const { rig, skin, release } = probe(look.id);
    const joints = skin.skeleton.bones;
    for (const direction of [-1, 1])
      for (const length of [1, 0.82]) {
        const track = planWalk(
          rig.pose,
          angles[i] - direction * 0.21,
          angles[i],
          direction,
          length,
        );
        const last = [new T.Vector3(), new T.Vector3()];
        const planted = [false, false];
        const steps = [0, 0];
        let slip = 0,
          unsupported = 0,
          dislocation = 0;
        for (let j = 0; j <= 135; j++) {
          const frame = track.sample(j / 60);
          rig.apply(frame, 1 / 60);
          unsupported = Math.max(unsupported, Math.min(...rig.clearance));
          for (const [index, f] of frame.feet.entries()) {
            const world = rig.contact[index]
              .clone()
              .applyQuaternion(yaw(frame.heading))
              .add(frame.position);
            const plantedNow = f.clearance < 1e-8;
            if (planted[index] && plantedNow)
              slip = Math.max(slip, world.distanceTo(last[index]));
            if (planted[index] && !plantedNow) steps[index]++;
            planted[index] = plantedNow;
            last[index].copy(world);
            const shin = 4 + 6 * index;
            const fromShin = ankle(sides[index], rig.pose)
              .applyMatrix4(skin.skeleton.boneInverses[shin])
              .applyMatrix4(joints[shin].matrixWorld);
            dislocation = Math.max(
              dislocation,
              fromShin.distanceTo(f.position),
            );
          }
        }
        expect(steps).toEqual([2, 2]);
        expect(slip).toBeLessThan(0.001);
        expect(unsupported).toBeLessThan(0.001);
        expect(dislocation).toBeLessThan(0.075);
        const end = track.sample(walkSeconds);
        expect(end.position.distanceTo(track.destination)).toBeLessThan(1e-6);
        expect(end.heading).toBeCloseTo(angles[i]);
      }
    release();
  }
});
test("hem panels trail a turn and settle on the bind pose", () => {
  const { rig, skin, release } = probe("roselle");
  const hem = skin.skeleton.bones.slice(-10);
  const distance = () => Math.max(...hem.map((j) => j.position.length()));
  rig.apply(rest(rig.pose, 0), 0);
  for (let j = 1; j <= 18; j++) rig.apply(rest(rig.pose, j * 0.042), 1 / 60);
  expect(distance()).toBeGreaterThan(0.08);
  for (let j = 0; j < 130; j++) rig.apply(rest(rig.pose, 0.756), 1 / 60);
  expect(distance()).toBeLessThan(0.002);
  release();
});
