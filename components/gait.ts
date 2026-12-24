import { Vector3 as V, Quaternion as Q, MathUtils } from "three";

// Units in the glTF files are decimetres. Local +Z is the direction of travel.
export const floor = -10.05;
const axis = new V(0, 1, 0);
export const yaw = (a: number) => new Q().setFromAxisAngle(axis, a);
export const smooth = (a: number, b: number, t: number) =>
  MathUtils.smoothstep(t, a, b);
export const smoother = (a: number, b: number, t: number) => {
  const x = MathUtils.clamp((t - a) / (b - a), 0, 1);
  return x * x * x * (x * (x * 6 - 15) + 10);
};
const { sin, cos, PI } = Math;
const mix = MathUtils.lerp;
export const sides = [-1, 1] as const;
export type Side = (typeof sides)[number];
const turn = (p: V, a: number) => p.applyAxisAngle(axis, a);
export const ankle = (s: Side, pose: number) =>
  new V(0.047 + s * (0.403 - 0.62 * pose), -8.49, -0.192 - 0.63 * s);
export const knee = (s: Side) => new V(0.425 * s, -4.21, 0.06 - 0.29 * s);
export const hip = (s: Side) => new V(0.73 * s, 0.02, -0.09);

// Snappier four-step editorial runway cadence.
export const walkSeconds = 1.92;
const cadence = 0.395;
const leadIn = 0.095;

// Interpolate the centre of mass through double-support positions. Clamped
// endpoint speeds keep the weight transfer into and out of stance unhurried.
function travel(points: V[], t: number) {
  const lastSeg = points.length - 2;
  const i = Math.min(lastSeg, Math.floor(t)),
    f = t - i;
  const a = points[i],
    b = points[i + 1];
  const va = i
    ? b
        .clone()
        .sub(points[i - 1])
        .multiplyScalar(0.5)
    : new V();
  const vb =
    i < lastSeg ? points[i + 2].clone().sub(a).multiplyScalar(0.5) : new V();
  return a
    .clone()
    .lerp(b, f * f * (3 - 2 * f))
    .addScaledVector(va, f * (1 - f) ** 2)
    .addScaledVector(vb, -f * f * (1 - f));
}

interface Step {
  position: V;
  angle: number;
}
export interface Foot {
  position: V;
  pitch: number;
  angle: number;
  clearance: number;
}
export type WalkFrame = {
  position: V;
  heading: number;
  feet: Foot[];
  swing: number;
  transfer: number;
  lead: number;
  drive: number;
  step: number;
  lean: number;
};
export type WalkMode = "enter" | "exit" | "wing";

export function rest(pose: number, heading: number): WalkFrame {
  return {
    position: new V(),
    heading,
    feet: sides.map((s) => ({
      position: ankle(s, pose),
      angle: 0,
      pitch: 0,
      clearance: 0,
    })),
    swing: 0,
    transfer: 0,
    lead: 0,
    drive: 0,
    step: 0,
    lean: 0,
  };
}

// Each shoe visits fixed world footprints. Only one foot leaves the ground at
// a time, with pronounced stiletto push-off, curved leg sweep, and soft strike.
function footAt(
  prints: Step[],
  s: Side,
  order: number,
  t: number,
  origin: V,
  heading: number,
  lift = 0.56,
  pitchAmp = 0.44,
  sweepOut = 0.34,
): Foot {
  const first = s === order ? 0 : 1;
  const maxStep = prints.length - 2;
  const i = Math.min(maxStep, t >= first + 2 ? 1 : 0);
  const a = prints[i],
    b = prints[i + 1];
  const u = MathUtils.clamp((t - first - 2 * i - 0.04) / 0.92, 0, 1);
  const last = s !== order && i === maxStep;
  const flight = sin(PI * u) ** 1.65;
  const angle = mix(a.angle, b.angle, smoother(0.02, 0.9, u));
  const pos = a.position.clone().lerp(b.position, smooth(0.07, 0.94, u));
  const pitch =
    (pitchAmp * sin(PI * smooth(0, 0.68, u)) -
      (pitchAmp * 0.32) * sin(PI * smooth(0.62, 1, u))) *
    (last ? 0.64 : 1);
  const clearance = lift * (last ? 0.62 : 1) * flight;
  const pivot = pitch > 0 ? 1.8 : -0.15;
  const height = -8.49 - floor;
  const dz = pivot * (1 - cos(pitch)) + height * sin(pitch);
  pos.add(
    turn(
      new V(
        s * sweepOut * flight,
        clearance + height * (cos(pitch) - 1) + pivot * sin(pitch),
        dz,
      ),
      angle,
    ),
  );
  turn(pos.sub(origin), -heading);
  return { position: pos, angle: angle - heading, pitch, clearance };
}

export function planWalk(
  pose: number,
  from: number,
  to: number,
  direction: number,
  length = 1,
  mode: WalkMode = "enter",
) {
  const dir = direction || 1;
  const order = -dir;
  const isExit = mode === "exit";
  const isWing = mode === "wing";

  // Align travel direction with stage motion: incoming enters on a graceful
  // front-diagonal; outgoing turns away into back-three-quarter depth.
  const course = isExit
    ? -dir * 2.18
    : isWing
      ? -dir * 0.86
      : -dir * 0.72;
  const total = (isExit ? 13.8 : isWing ? 8.2 : 15.8) * length;
  const lateralOffset = isWing ? 0.36 : 0.24;
  const track = (lateral: number, forward: number) =>
    turn(new V(lateral, -8.49, forward * length), course);
  const destination = turn(new V(0, 0, total), course);

  const mid1 = isExit ? 4.2 : isWing ? 2.5 : 4.75;
  const mid2 = isExit ? 9.1 : isWing ? 5.5 : 10.35;
  const footYaw1 = isExit ? course + dir * 0.16 : course - dir * 0.12;
  const footYaw2 = isExit ? -dir * 1.15 : course - dir * 0.04;

  const prints = sides.map((s) => [
    { position: turn(ankle(s, pose), from), angle: from },
    {
      position: track(s * lateralOffset, s === order ? mid1 : mid2),
      angle:
        (s === order ? footYaw1 : footYaw2) +
        (s === order ? 0.08 : -0.04) * dir,
    },
    { position: turn(ankle(s, pose), to).add(destination), angle: to },
  ]);

  const middle = (a: V, b: V) => a.clone().lerp(b, 0.5).setY(0);
  const [lead, follow] =
    order === 1 ? [prints[1], prints[0]] : [prints[0], prints[1]];
  const path = [
    new V(),
    middle(follow[0].position, lead[1].position),
    middle(prints[1][1].position, prints[0][1].position),
    middle(follow[1].position, lead[2].position),
    destination,
  ];

  // Eyes initiate turns, shoulders follow, hips settle last. Incoming opens
  // slightly more into profile mid-stride before sweeping front onto the mark.
  const midHeading = isExit
    ? -dir * 2.18
    : isWing
      ? -dir * 0.92
      : course - dir * 0.28;
  const angle = (raw: number) => {
    if (isExit) {
      return (
        mix(from, midHeading, smoother(-0.18, 1.55, raw)) +
        (to - midHeading) * smoother(1.95, 4.32, raw)
      );
    }
    return (
      mix(from, midHeading, smoother(-0.12, 1.32, raw)) +
      (to - midHeading) * smoother(1.98, 4.25, raw)
    );
  };

  const lift = isWing ? 0.34 : isExit ? 0.48 : 0.56;
  const pitchAmp = isWing ? 0.28 : isExit ? 0.39 : 0.44;
  const sweepOut = isWing ? 0.22 : 0.34;
  const swayAmp = isWing ? 0.18 : 0.32;

  function sample(seconds: number): WalkFrame {
    const raw = (seconds - leadIn) / cadence;
    const t = MathUtils.clamp(raw, 0, 4);
    const heading = angle(raw);
    const drive = smooth(-0.32, 0.58, raw) * (1 - smooth(3.15, 4.48, raw));
    const transfer = -order * sin(PI * t) * drive;
    const swing = -order * cos(PI * (t - 0.08)) * drive;
    const position = travel(path, t).add(
      turn(new V(transfer * swayAmp, 0, 0), heading),
    );
    const feet = prints.map((f, i) =>
      footAt(f, sides[i], order, t, position, heading, lift, pitchAmp, sweepOut),
    );
    return {
      position,
      heading,
      feet,
      drive,
      swing,
      transfer,
      step: t,
      lead: angle(raw + 0.45) - heading,
      lean:
        drive * 0.036 +
        0.026 * sin(PI * smooth(-0.22, 0.85, raw)) -
        0.024 * sin(PI * smooth(3.0, 4.48, raw)),
    };
  }
  return { sample, destination };
}

// Graceful heeled pivot-walk in place used during the product story film.
// Feet lift and step around the turn circle so heels never twist on the floor.
export function planTurn(
  pose: number,
  from: number,
  mid: number,
  to: number,
  duration = 1.9,
  stepRadius = 0.28,
) {
  const delta = mid - from + (to - mid);
  const turnSign = Math.sign(mid - from || delta || 1);
  const order: Side = turnSign > 0 ? -1 : 1;
  const a1 = mix(from, mid, 0.65);
  const a2 = mid;
  const prints = sides.map((s) => {
    const stepShift = s === order ? stepRadius : -stepRadius * 0.55;
    return [
      { position: turn(ankle(s, pose), from), angle: from },
      {
        position: turn(
          new V(s * 0.34, -8.49, stepShift),
          s === order ? a1 : a2,
        ),
        angle: s === order ? a1 : a2,
      },
      { position: turn(ankle(s, pose), to), angle: to },
    ];
  });
  const middle = (a: V, b: V) => a.clone().lerp(b, 0.5).setY(0);
  const [lead, follow] =
    order === 1 ? [prints[1], prints[0]] : [prints[0], prints[1]];
  const path = [
    new V(),
    middle(follow[0].position, lead[1].position).multiplyScalar(0.55),
    middle(prints[1][1].position, prints[0][1].position).multiplyScalar(0.55),
    middle(follow[1].position, lead[2].position).multiplyScalar(0.55),
    new V(),
  ];

  const angle = (raw: number) =>
    mix(from, mid, smoother(-0.1, 2.0, raw)) +
    (to - mid) * smoother(1.9, 4.15, raw);

  const stepCadence = (duration - 0.14) / 4;
  function sample(seconds: number): WalkFrame {
    const raw = (seconds - 0.04) / Math.max(0.2, stepCadence);
    const t = MathUtils.clamp(raw, 0, 4);
    const heading = angle(raw);
    const env = smooth(-0.2, 0.6, raw) * (1 - smooth(3.15, 4.3, raw));
    const drive = env * Math.min(1, 0.45 + Math.abs(mid - from) * 0.28 + Math.abs(to - mid) * 0.22);
    const transfer = -order * sin(PI * t) * drive * 0.85;
    const swing = -order * cos(PI * (t - 0.08)) * drive * 0.72;
    const position = travel(path, t).add(
      turn(new V(transfer * 0.18, 0, 0), heading),
    );
    const feet = prints.map((f, i) =>
      footAt(f, sides[i], order, t, position, heading, 0.34, 0.3, 0.18),
    );
    return {
      position,
      heading,
      feet,
      drive,
      swing,
      transfer,
      step: t,
      lead: angle(raw + 0.42) - heading,
      lean: 0.018 * sin(PI * smooth(0, 4, t)) * Math.sign(mid - from || 1),
    };
  }
  return { sample, duration, destination: new V() };
}

export type Walk = ReturnType<typeof planWalk>;
export type Turn = ReturnType<typeof planTurn>;
