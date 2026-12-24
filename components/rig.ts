import * as T from "three";
import { Vector3 as V, Quaternion as Q, MathUtils as M } from "three";
import {
  ankle,
  hip,
  knee,
  sides,
  smooth,
  yaw,
  type WalkFrame,
  type Side,
} from "./gait";
import type { atelier } from "./materials";

const { sin, cos, PI } = Math;
const rotate = (x: number, y: number, z: number) =>
  new Q().setFromEuler(new T.Euler(x, y, z, "YXZ"));
const hemDepth: Record<string, number> = {
  nuit: 9.49,
  sable: 3.15,
  roselle: 4.48,
  ivoire: 2.52,
  terre: 7.41,
};
const poses: Record<string, number> = {
  roselle: 0.29,
  ivoire: -0.25,
  sable: -0.18,
  nuit: 0.26,
  terre: -0.26,
};
const panels = 10;
const shoulder = (s: Side) => new V(s * 1.42, 4.51, -0.105);
const elbow = (s: Side) => new V(s * 1.9, 2.36, -0.09);
const neck = new V(0, 5.35, 0);
const ribs = new V(0, 2.04, 0);

// Each solver emits a rigid transform from the bind pose in model space.
// Detached binding lets all meshes share one palette of joints.
class Joint extends T.Bone {
  constructor(
    readonly bindPoint: V,
    readonly slot: number,
  ) {
    super();
    this.position.copy(bindPoint);
    this.updateMatrixWorld();
  }
  setPose(p: V, q: Q) {
    this.position.copy(p);
    this.quaternion.copy(q);
  }
  transform(p: V) {
    return p
      .clone()
      .sub(this.bindPoint)
      .applyQuaternion(this.quaternion)
      .add(this.position);
  }
}

// A damped mass follows its moving anchor. Substeps keep it stable at low fps.
class Spring {
  value = new V();
  velocity = new V();
  advance(target: V, dt: number, frequency: number, damping: number) {
    for (let left = Math.min(dt, 0.12); left > 0; left -= 1 / 120) {
      const h = Math.min(left, 1 / 120);
      this.velocity
        .multiplyScalar(1 - 2 * frequency * damping * h)
        .addScaledVector(target, frequency ** 2 * h)
        .addScaledVector(this.value, -(frequency ** 2) * h);
      this.value.addScaledVector(this.velocity, h);
    }
    if (
      !dt ||
      this.value.distanceToSquared(target) + this.velocity.lengthSq() < 1e-7
    ) {
      this.value.copy(target);
      this.velocity.setScalar(0);
    }
    return this.value;
  }
}

// Isolate each disconnected sleeve, cuff, shoe, and lower leg by topology.
// In the original stance some knee vertices cross the centreline.
function islands(g: T.BufferGeometry, body: boolean) {
  const p = g.getAttribute("position"),
    indices = g.index!.array;
  const parent = new Int32Array(p.count);
  const sums = new Float32Array(p.count),
    count = new Int32Array(p.count);
  for (let i = 0; i < p.count; i++) parent[i] = i;
  function find(i: number): number {
    while (i !== parent[i]) {
      parent[i] = parent[parent[i]];
      i = parent[i];
    }
    return i;
  }
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i],
      b = indices[i + 1],
      c = indices[i + 2];
    if (body && Math.max(p.getY(a), p.getY(b), p.getY(c)) > -1.6) continue;
    const root = find(a);
    parent[find(b)] = root;
    parent[find(c)] = root;
  }
  for (let i = 0; i < p.count; i++) {
    const root = find(i);
    sums[root] += p.getX(i);
    count[root]++;
  }
  return (i: number) => {
    const r = find(i);
    return sums[r] / count[r];
  };
}

export function makeRig(
  form: T.Group,
  garment: T.Group,
  stock: ReturnType<typeof atelier>,
  id: string,
) {
  const pose = poses[id],
    depth = hemDepth[id],
    long = depth > 6;
  const joints: Joint[] = [];
  const bone = (v = new V()) => {
    const b = new Joint(v, joints.length);
    joints.push(b);
    return b;
  };
  const pelvis = bone(),
    chest = bone(ribs),
    head = bone(neck);
  const limbs = sides.map((s) => ({
    thigh: bone(hip(s)),
    calf: bone(knee(s)),
    shoe: bone(ankle(s, pose)),
    arm: bone(shoulder(s)),
    forearm: bone(elbow(s)),
    cuff: bone(elbow(s)),
    lag: new Spring(),
  }));
  const skirt = Array.from({ length: panels }, (_, i) => ({
    joint: bone(),
    lag: new Spring(),
    x: sin((i * 2 * PI) / panels),
    z: cos((i * 2 * PI) / panels),
  }));
  const skeleton = new T.Skeleton(joints);
  const group = new T.Group();
  const meshes: T.SkinnedMesh<T.BufferGeometry, T.MeshStandardMaterial>[] = [];
  const starts = joints.map((j) => ({
    p: j.position.clone(),
    q: j.quaternion.clone(),
  }));
  function capture() {
    joints.forEach((j, i) => {
      starts[i].p.copy(j.position);
      starts[i].q.copy(j.quaternion);
    });
  }
  function skin(obj: T.Mesh, body: boolean) {
    const g = obj.geometry.clone() as T.BufferGeometry;
    const name = obj.name;
    const p = g.getAttribute("position");
    const resin = name === "resin";
    const center = islands(g, resin);
    const weights = new Float32Array(p.count * 4);
    const indices = new Uint16Array(p.count * 4);
    if (resin) {
      const ix = g.index!.array,
        visible = [];
      const trim = (
        {
          nuit: -9.28,
          terre: -7.12,
          sable: -1.95,
          ivoire: -1.86,
          roselle: -3.32,
        } as Record<string, number>
      )[id];
      for (let k = 0; k < ix.length; k += 3) {
        const x = Math.abs(p.getX(ix[k])),
          y = p.getY(ix[k]);
        if (id === "sable" && y > 0.58 && y < 4.87) continue;
        if (y > trim && y < 3.49 && x < (y > 2.9 ? 1.37 : y > 1 ? 1.51 : 1.98))
          continue;
        visible.push(ix[k], ix[k + 1], ix[k + 2]);
      }
      g.setIndex(visible);
    }
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i),
        u = Math.abs(x);
      const leg = body && y < -1.65;
      const sleeve =
        !body &&
        ["sand", "print", "lace"].includes(name) &&
        Math.abs(center(i)) > 1.18;
      const side = (leg || sleeve ? center(i) : x) < 0 ? -1 : 1;
      const limb = limbs[side < 0 ? 0 : 1];
      const isArm = sleeve || (body && !leg && u > 1.36 && y < 4.94);
      const arm = isArm
        ? (sleeve ? 1 : smooth(1.39, 1.78, u)) * (1 - smooth(-1.2, 3.3, y))
        : 0;
      const hipBias = 1 - smooth(0, 5.55, Math.abs(y + 0.4));
      // Preserve the individual resting poses before assigning skin weights.
      const dx =
        pose * (hipBias - 0.52 * smooth(2, 5.8, y)) * (1 - arm) +
        arm * side * (pose > 0.28 ? 0.43 : 0.02);
      p.setXYZ(
        i,
        x + dx - (leg ? smooth(4.3, 8.7, -y) * side * pose * 0.62 : 0),
        y - pose * x * 0.22 * hipBias,
        z + arm * pose * 0.32 * side,
      );
      let cursor = 4 * i;
      function bind(j: Joint, w: number) {
        if (w > 0) {
          indices[cursor] = j.slot;
          weights[cursor++] = w;
        }
      }
      if (leg) {
        const foot = smooth(7.94, 8.46, -y),
          lower = smooth(3.72, 4.67, -y);
        bind(limb.thigh, 1 - lower);
        bind(limb.calf, lower - foot);
        bind(limb.shoe, foot);
      } else if (isArm) {
        const a =
          (sleeve ? 1 : smooth(1.36, 1.87, u)) * (1 - smooth(3.69, 4.96, y));
        const b = 1 - smooth(1.93, 2.77, y);
        const drape = sleeve
          ? (id === "roselle" ? 0.85 : 0.28) * (1 - smooth(1.32, 3.38, y))
          : 0;
        bind(chest, 1 - a);
        bind(limb.arm, a * (1 - b) * (1 - drape));
        bind(limb.forearm, a * b * (1 - drape));
        bind(limb.cuff, a * drape);
      } else if (!body && y < 0) {
        const k = (((Math.atan2(x, z) + 2 * PI) * panels) / (2 * PI)) % panels;
        const sector = Math.floor(k),
          frac = k - sector;
        const w = smooth(0.12, depth, -y);
        bind(pelvis, 1 - w);
        bind(skirt[sector].joint, w * (1 - frac));
        bind(skirt[(sector + 1) % panels].joint, w * frac);
      } else {
        const h = smooth(5.12, 5.8, y),
          c = smooth(0.85, 3.65, y);
        bind(pelvis, 1 - c);
        bind(chest, c - h);
        bind(head, h);
      }
    }
    g.setAttribute("skinIndex", new T.Uint16BufferAttribute(indices, 4));
    g.setAttribute("skinWeight", new T.Float32BufferAttribute(weights, 4));
    const mesh = new T.SkinnedMesh(g, stock.palette[name]);
    mesh.bindMode = T.DetachedBindMode;
    mesh.bind(skeleton, new T.Matrix4());
    mesh.frustumCulled = false;
    meshes.push(mesh);
    group.add(mesh);
  }
  for (const source of [form, garment])
    source.traverse((o) => {
      if (o instanceof T.Mesh) skin(o, source === form);
    });
  let previousYaw: number | undefined;
  let sleeping = false;
  const contact = sides.map((s) => ankle(s, pose));
  const clearance = [0, 0];
  function apply(frame: WalkFrame, dt: number, blend = 1, gesture = 0) {
    const { feet, drive, lead, transfer, swing, lean, heading } = frame;
    if (
      sleeping &&
      heading === previousYaw &&
      blend === 1 &&
      drive === 0 &&
      gesture === 0 &&
      lead === 0
    )
      return false;
    const rate =
      dt && previousYaw !== undefined
        ? M.clamp((heading - previousYaw) / Math.max(dt, 1 / 120), -4, 4)
        : 0;
    previousYaw = heading;
    const twist = rotate(
      0,
      -swing * 0.119 + gesture * 0.04,
      -transfer * 0.051 - gesture * 0.028,
    );
    const hips = sides.map((s) => hip(s).applyQuaternion(twist));
    let rise = -(0.048 * drive + 0.018 * gesture ** 2);
    // Respect the maximum leg reach at double support. The pelvis rises as
    // the free leg passes the supporting one, then lowers for heel strike.
    for (let i = 0; i < 2; i++) {
      const s = sides[i],
        a = feet[i].position,
        h = hips[i];
      const reach =
        hip(s).distanceTo(knee(s)) +
        knee(s).distanceTo(ankle(s, pose)) -
        0.012 * drive;
      const span = (h.x - a.x) ** 2 + (h.z - a.z) ** 2;
      rise = Math.min(
        rise,
        a.y + Math.sqrt(Math.max(0, reach ** 2 - span)) - h.y,
      );
    }
    const offset = new V(gesture * 0.055, rise, 0);
    pelvis.setPose(offset, twist);
    const upper = rotate(
      lean,
      lead * 0.54 + swing * 0.112 - gesture * 0.063,
      transfer * 0.032 + gesture * 0.021,
    );
    chest.setPose(pelvis.transform(ribs), upper);
    head.setPose(
      chest.transform(neck),
      rotate(
        -drive * 0.027,
        lead * 0.96 - swing * 0.036 - gesture * 0.15,
        -transfer * 0.015,
      ),
    );
    const knees: V[] = [];
    for (let i = 0; i < 2; i++) {
      const s = sides[i],
        l = limbs[i],
        f = feet[i],
        a = f.position,
        h = pelvis.transform(hip(s)),
        k = knee(s);
      const down = a.clone().sub(h);
      const length = down.length();
      down.normalize();
      const thigh = k.distanceTo(hip(s)),
        shin = k.distanceTo(ankle(s, pose));
      const along =
        (thigh * thigh - shin * shin + length * length) / (2 * length);
      const pole = new V(0.05 * s, 0, 1).applyQuaternion(yaw(f.angle * 0.26));
      pole.addScaledVector(down, -pole.dot(down)).normalize();
      const bend = Math.sqrt(Math.max(0, thigh ** 2 - along ** 2));
      const joint = h
        .clone()
        .addScaledVector(down, along)
        .addScaledVector(pole, bend);
      // Keep the sculpted knee position at rest.
      joint.lerp(
        k,
        1 -
          Math.max(
            drive,
            smooth(0.001, 0.045, f.clearance),
            Math.abs(gesture) * 0.46,
          ),
      );
      knees.push(joint);
      l.thigh.setPose(
        h,
        new Q().setFromUnitVectors(
          k.clone().sub(hip(s)).normalize(),
          joint.clone().sub(h).normalize(),
        ),
      );
      l.calf.setPose(
        joint,
        new Q().setFromUnitVectors(
          ankle(s, pose).sub(k).normalize(),
          a.clone().sub(joint).normalize(),
        ),
      );
      l.shoe.setPose(a, rotate(f.pitch, f.angle, 0));
      const sweep = s * swing;
      const upperArm = upper
        .clone()
        .multiply(rotate(sweep * 0.219 + drive * 0.042, 0, -s * drive * 0.073));
      const fore = upperArm
        .clone()
        .multiply(
          rotate(-drive * 0.119 + transfer * s * 0.048, 0, -s * 0.017 * drive),
        );
      l.arm.setPose(chest.transform(shoulder(s)), upperArm);
      l.forearm.setPose(l.arm.transform(elbow(s)), fore);
      // Gathered sleeves lag the elbow; the lace cuff travels with the sleeve.
      const lag = l.lag.advance(
        new V(rate * 0.018, 0.046 * drive, sweep * 0.25 + rate * s * 0.085),
        dt,
        16,
        0.59,
      );
      l.cuff.setPose(l.forearm.position.clone().add(lag), fore);
    }
    for (const panel of skirt) {
      const { x, z } = panel;
      const k = x * 0.5 + 0.5;
      const kneeZ = mix(knees[0].z - knee(-1).z, knees[1].z - knee(1).z, k);
      const shoeZ = mix(
        feet[0].position.z - ankle(-1, pose).z,
        feet[1].position.z - ankle(1, pose).z,
        k,
      );
      const drag = long ? 0.165 : 0.064;
      const target = new V(
        -rate * z * drag - transfer * drag,
        -rise * 0.43 + Math.abs(rate) * drag * 0.35,
        rate * x * drag - drive * drag * 1.6 + transfer * x * drag,
      );
      const lag = panel.lag.advance(
        target,
        dt,
        (long ? 9.3 : 13.7) + x * 0.91 + z * 0.66,
        long ? 0.49 : 0.58,
      );
      const push = long
        ? mix(kneeZ, shoeZ, 0.69)
        : kneeZ * Math.min(1, depth / 4.2);
      // Keep the moving surface outside both kneecaps. The leading
      // shoe also pushes the silk forward on the floor-length gown.
      const reach = Math.max(knees[0].z, knees[1].z);
      const kneeGuard = Math.max(0, reach - 0.48) * 0.48;
      const toeGuard =
        id === "nuit"
          ? Math.max(0, feet[0].position.z - 0.44, feet[1].position.z) * 0.53
          : 0;
      const guard = (long ? toeGuard : kneeGuard) * Math.max(0, z);
      const extra = drive * (long ? 0.57 : 0.32);
      const delta = new V(
        lag.x + x * extra * 0.65,
        lag.y + Math.abs(push) * 0.085,
        lag.z + push * 0.91 + z * extra + guard,
      );
      panel.joint.setPose(offset.clone().add(delta), twist);
    }
    let settling = false;
    for (let i = 0; i < joints.length; i++) {
      const b = joints[i];
      if (blend < 1) {
        b.position.lerp(starts[i].p, 1 - blend);
        b.quaternion.slerp(starts[i].q, 1 - blend);
      }
      b.updateMatrixWorld();
    }
    for (let i = 0; i < 2; i++) {
      contact[i].copy(
        limbs[i].shoe.transform(
          ankle(sides[i], pose).add(new V(0, -1.56, 0.81)),
        ),
      );
      clearance[i] = Math.max(0, contact[i].y + 10.05);
      settling ||= limbs[i].lag.velocity.lengthSq() > 0.00001;
    }
    settling ||= skirt.some((p) => p.lag.velocity.lengthSq() > 0.00001);
    sleeping =
      !settling && drive === 0 && lead === 0 && gesture === 0 && blend === 1;
    return settling;
  }
  return {
    group,
    pose,
    capture,
    apply,
    contact,
    clearance,
    dispose() {
      skeleton.dispose();
      meshes.forEach((m) => m.geometry.dispose());
    },
  };
}
const mix = M.lerp;
