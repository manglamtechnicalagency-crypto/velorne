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

type ClothProfile = {
  freq: number;
  damp: number;
  drag: number;
  flare: number;
  tilt: number;
  wave: number;
  cuffFreq: number;
  cuffDamp: number;
};

// Material-tuned secondary motion matching each look's fabric weight and drape.
const clothProfiles: Record<string, ClothProfile> = {
  nuit: {
    freq: 6.8,
    damp: 0.36,
    drag: 0.16,
    flare: 0.15,
    tilt: 0.055,
    wave: 0.11,
    cuffFreq: 12,
    cuffDamp: 0.45,
  },
  terre: {
    freq: 8.2,
    damp: 0.38,
    drag: 0.135,
    flare: 0.135,
    tilt: 0.055,
    wave: 0.1,
    cuffFreq: 12,
    cuffDamp: 0.45,
  },
  roselle: {
    freq: 11.4,
    damp: 0.46,
    drag: 0.08,
    flare: 0.095,
    tilt: 0.048,
    wave: 0.075,
    cuffFreq: 10.6,
    cuffDamp: 0.4,
  },
  sable: {
    freq: 10.0,
    damp: 0.43,
    drag: 0.095,
    flare: 0.11,
    tilt: 0.05,
    wave: 0.08,
    cuffFreq: 12.2,
    cuffDamp: 0.44,
  },
  ivoire: {
    freq: 12.6,
    damp: 0.48,
    drag: 0.08,
    flare: 0.13,
    tilt: 0.055,
    wave: 0.07,
    cuffFreq: 13,
    cuffDamp: 0.48,
  },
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
// When paused (dt === 0, snap === false), preserve current deformation instead
// of snapping flat.
class Spring {
  value = new V();
  velocity = new V();
  advance(
    target: V,
    dt: number,
    frequency: number,
    damping: number,
    snap = false,
  ) {
    if (snap) {
      this.value.copy(target);
      this.velocity.setScalar(0);
      return this.value;
    }
    if (dt <= 0) return this.value;
    for (let left = Math.min(dt, 0.12); left > 0; left -= 1 / 120) {
      const h = Math.min(left, 1 / 120);
      const decay = Math.max(0, 1 - 2 * frequency * damping * h);
      this.velocity
        .multiplyScalar(decay)
        .addScaledVector(target, frequency ** 2 * h)
        .addScaledVector(this.value, -(frequency ** 2) * h);
      this.value.addScaledVector(this.velocity, h);
    }
    if (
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
    long = depth > 6,
    cloth = clothProfiles[id] ?? clothProfiles.sable;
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
  const skirt = Array.from({ length: panels }, (_, i) => {
    const angle = (i * 2 * PI) / panels;
    return {
      joint: bone(),
      lag: new Spring(),
      angle,
      x: sin(angle),
      z: cos(angle),
    };
  });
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
          ? (id === "roselle" ? 0.88 : 0.34) * (1 - smooth(1.32, 3.38, y))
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
  let wavePhase = 0;
  let sleeping = false;
  const contact = sides.map((s) => ankle(s, pose));
  const clearance = [0, 0];
  function apply(
    frame: WalkFrame,
    dt: number,
    blend = 1,
    gesture = 0,
    breath = 0,
    snap = false,
  ) {
    const { feet, drive, lead, transfer, swing, lean, heading, step } = frame;
    if (
      !snap &&
      sleeping &&
      heading === previousYaw &&
      blend === 1 &&
      drive === 0 &&
      gesture === 0 &&
      lead === 0 &&
      breath === 0
    )
      return false;
    const rate =
      dt > 0 && previousYaw !== undefined && !snap
        ? M.clamp((heading - previousYaw) / Math.max(dt, 1 / 120), -4.5, 4.5)
        : 0;
    previousYaw = heading;
    const absRate = Math.abs(rate);
    const waveEnergy = Math.min(1, drive * 0.85 + absRate * 0.28);
    if (dt > 0) wavePhase += dt * (4.2 + drive * 4.4 + absRate * 2.1);

    // Expressive pelvis drop/pop, axial twist, and subtle lumbar pitch rhythm.
    const twist = rotate(
      drive * 0.024 * cos(2 * PI * step) + breath * 0.004,
      -swing * 0.195 + gesture * 0.06,
      -transfer * 0.092 - gesture * 0.036,
    );
    const hips = sides.map((s) => hip(s).applyQuaternion(twist));
    let rise = -(0.055 * drive + 0.02 * gesture ** 2);
    // Respect maximum leg reach at double support. The pelvis rises cleanly
    // over the supporting stance leg and dips softly into each heel strike.
    for (let i = 0; i < 2; i++) {
      const s = sides[i],
        a = feet[i].position,
        h = hips[i];
      const reach =
        hip(s).distanceTo(knee(s)) +
        knee(s).distanceTo(ankle(s, pose)) -
        0.015 * drive;
      const span = (h.x - a.x) ** 2 + (h.z - a.z) ** 2;
      rise = Math.min(
        rise,
        a.y + Math.sqrt(Math.max(0, reach ** 2 - span)) - h.y,
      );
    }
    const offset = new V(gesture * 0.065, rise, 0);
    pelvis.setPose(offset, twist);

    // Thoracic counter-rotation levels shoulders smoothly against hip swing.
    const upper = rotate(
      lean + breath * 0.014,
      lead * 0.56 + swing * 0.185 - gesture * 0.082,
      transfer * 0.068 + gesture * 0.025 + breath * 0.005,
    );
    const chestPos = pelvis.transform(ribs);
    chestPos.y += breath * 0.024;
    chest.setPose(chestPos, upper);

    // Head anticipates turns and floats calmly above the moving shoulders.
    head.setPose(
      chest.transform(neck),
      rotate(
        -drive * 0.03 + breath * 0.008,
        lead * 1.04 - swing * 0.065 - gesture * 0.16,
        -transfer * 0.025 - breath * 0.004,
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
      const pole = new V(0.055 * s, 0, 1).applyQuaternion(yaw(f.angle * 0.34));
      pole.addScaledVector(down, -pole.dot(down)).normalize();
      const bend = Math.sqrt(Math.max(0, thigh ** 2 - along ** 2));
      const joint = h
        .clone()
        .addScaledVector(down, along)
        .addScaledVector(pole, bend);
      // Preserve the sculpted resting knee silhouette at stillness.
      joint.lerp(
        k,
        1 -
          Math.max(
            drive,
            smooth(0.001, 0.045, f.clearance),
            Math.abs(gesture) * 0.5,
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

      // Graceful runway arm swing with outward poise and delayed elbow bend.
      const sweep = s * swing;
      const forwardBend = Math.max(0, sweep + 0.25);
      const armOut = -s * (0.062 * drive + Math.abs(gesture) * 0.052 + breath * 0.01);
      const upperArm = upper
        .clone()
        .multiply(rotate(sweep * 0.35 + drive * 0.04, 0, armOut));
      const fore = upperArm
        .clone()
        .multiply(
          rotate(
            -(0.06 + 0.175 * forwardBend) * drive +
              transfer * s * 0.065 +
              M.clamp(rate * s * 0.03, -0.1, 0.1),
            M.clamp(-rate * 0.035, -0.12, 0.12),
            -s * (0.025 * drive + Math.abs(rate) * 0.018),
          ),
        );
      l.arm.setPose(chest.transform(shoulder(s)), upperArm);
      l.forearm.setPose(l.arm.transform(elbow(s)), fore);

      // Gathered silk sleeves and lace cuffs bounce softly with heel strikes
      // and trail elbow rotation during turns.
      const cuffTarget = new V(
        rate * 0.028 * s,
        -rise * 0.38 + drive * 0.07 + breath * 0.014,
        sweep * 0.34 + rate * s * 0.115,
      );
      const lag = l.lag.advance(
        cuffTarget,
        dt,
        cloth.cuffFreq,
        cloth.cuffDamp,
        snap,
      );
      const cuffTilt = rotate(
        M.clamp(lag.z * 0.22, -0.22, 0.22),
        M.clamp(-rate * 0.045, -0.14, 0.14),
        M.clamp(lag.x * 0.22, -0.2, 0.2),
      );
      l.cuff.setPose(l.forearm.position.clone().add(lag), fore.clone().multiply(cuffTilt));
    }

    // Layered skirt physics: inertial translation, centrifugal bell flare,
    // helical turn swirl, traveling hem ripple, and hinged angular panel tilt.
    const centrifugal = Math.min(0.65, absRate * absRate * 0.12);
    for (const panel of skirt) {
      const { x, z, angle } = panel;
      const k = x * 0.5 + 0.5;
      const kneeZ = mix(knees[0].z - knee(-1).z, knees[1].z - knee(1).z, k);
      const shoeZ = mix(
        feet[0].position.z - ankle(-1, pose).z,
        feet[1].position.z - ankle(1, pose).z,
        k,
      );
      const ripple =
        cloth.wave *
        waveEnergy *
        (0.65 * sin(angle * 2 - wavePhase) +
          0.35 * sin(angle * 3 + wavePhase * 1.37));
      const flareOut =
        cloth.flare * (centrifugal + drive * 0.36 + Math.abs(breath) * 0.06);
      const drag = cloth.drag;
      const target = new V(
        -rate * z * drag * 1.05 - transfer * drag * 0.85 + x * (flareOut + ripple * 0.5),
        -rise * 0.42 + absRate * drag * 0.32 + Math.abs(ripple) * 0.09 + breath * 0.01,
        rate * x * drag * 1.05 -
          drive * drag * 1.3 +
          transfer * x * drag * 0.75 +
          z * (flareOut + ripple * 0.58),
      );
      const lag = panel.lag.advance(
        target,
        dt,
        cloth.freq + x * 0.95 + z * 0.72,
        cloth.damp,
        snap,
      );
      const push = long
        ? mix(kneeZ, shoeZ, 0.72)
        : kneeZ * Math.min(1, depth / 4.0);
      // Keep moving fabric clear of forward knees and floor-length gown toes.
      const reach = Math.max(knees[0].z, knees[1].z);
      const kneeGuard = Math.max(0, reach - 0.44) * 0.56;
      const toeGuard =
        id === "nuit"
          ? Math.max(0, feet[0].position.z - 0.4, feet[1].position.z) * 0.58
          : id === "terre"
            ? Math.max(0, knees[0].z - 0.35, knees[1].z - 0.35) * 0.44
            : 0;
      const guard = (long ? toeGuard : kneeGuard) * Math.max(0, z);
      const extra = drive * (long ? 0.5 : 0.24);
      const dx = M.clamp(lag.x + x * extra * 0.6, -0.58, 0.58);
      const dz = M.clamp(lag.z + push * 0.92 + z * extra + guard, -0.85, 0.95);
      const dy = M.clamp(lag.y + Math.abs(push) * 0.085, -0.35, 0.45);
      // Gentle radial/trailing tilt hinged from the waist so fluted and long
      // hems bloom smoothly without skewing fitted skirt silhouettes.
      const tiltX = M.clamp((dz * 0.6 + lag.z * 0.5) * cloth.tilt, -0.095, 0.095);
      const tiltZ = M.clamp((dx * 0.6 + lag.x * 0.5) * cloth.tilt, -0.095, 0.095);
      const swirlY = M.clamp(-rate * (long ? 0.05 : 0.032), -0.1, 0.1);
      panel.joint.setPose(
        offset.clone().add(new V(dx, dy, dz)),
        twist.clone().multiply(rotate(tiltX, swirlY, tiltZ)),
      );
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
      !settling &&
      drive === 0 &&
      lead === 0 &&
      gesture === 0 &&
      breath === 0 &&
      blend === 1;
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
