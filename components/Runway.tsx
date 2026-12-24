"use client";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer, useGLTF } from "@react-three/drei";
import gsap from "gsap";
import * as T from "three";
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { looks, wrap, type SceneProps } from "./catalog";
import { atelier, contactMap } from "./materials";

// Keep the film in sync with the chapter clock even on slow renderers.
gsap.ticker.lagSmoothing(0);
const rad = 2 * Math.tan((11 * Math.PI) / 180);
const files = ["form", ...looks.map((l) => l.id)].map(
  (id) => "/models/" + id + ".glb",
);
const poise = [0.24, 0.05, -0.165, -0.54, 0.15];
import { makeRig } from "./rig";
import { planWalk, rest, smooth, walkSeconds, type Walk } from "./gait";

type Crossing = { walk: Walk; start: T.Vector3; incoming: boolean };
const mix = T.MathUtils.lerp;
// Keep the original composition at each stop. Between stops the camera
// follows the walking figures instead of orbiting all five at once.
function mark(
  i: number,
  slot: number,
  solo: number,
  base: number,
  aspect: number,
  spacing: number,
) {
  const offset = wrap(i - slot + 2.5) - 2.5;
  const gap = Math.abs(offset),
    near = Math.min(1, gap),
    weight = smooth(0, 1, near);
  const more = Math.max(0, gap - 1),
    side = Math.sign(offset);
  const travel = spacing * near + (spacing > 0.3 ? 0.47 : 0.18) * more;
  const depth = 0.55 * weight + 0.276 * more + Math.max(0, more - 1) * 1.9;
  const position = new T.Vector3(
    side * (travel + solo * 0.68 * near) * aspect * base * (1 + depth),
    -0.32 * weight,
    (-base / rad) * (depth + solo * near * 0.74),
  );
  return { position, angle: poise[i] - side * 0.21 * weight, weight, gap };
}
function Lighting() {
  return (
    <>
      <hemisphereLight args={["#fffaf6", "#e3e4eb", 1.37]} />
      <directionalLight
        position={[-5, 8, 5]}
        intensity={1.59}
        color="#fffaf4"
      />
      <directionalLight position={[4, 6, -4]} intensity={1.35} />
      <Environment frames={1} resolution={128}>
        <Lightformer
          form="rect"
          intensity={4}
          position={[-4, 4, 3]}
          rotation={[0, Math.PI / 3, 0]}
          scale={[2, 8, 1]}
        />
        <Lightformer
          form="rect"
          intensity={2.8}
          position={[4, 2, 2]}
          rotation={[0, -Math.PI / 3, 0]}
          scale={[1.4, 7, 1]}
        />
        <Lightformer
          form="rect"
          intensity={4}
          position={[1, 5, -3]}
          scale={[7, 2, 1]}
        />
        <Lightformer
          form="rect"
          intensity={2}
          position={[0, 6, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[5, 3, 1]}
        />
      </Environment>
    </>
  );
}

function Title({ width, label }: { width: number; label: string }) {
  const material = useRef<T.MeshBasicMaterial>(null!);
  const invalidate = useThree((s) => s.invalidate);
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 2048;
    canvas.height = 512;
    return new T.CanvasTexture(canvas);
  }, []);
  useEffect(() => {
    let cancelled = false;
    const font = '300 320px "Barlow Condensed"';
    const tl = gsap.timeline({ onUpdate: invalidate });
    document.fonts.load(font).then(() => {
      if (cancelled) return;
      const ctx = texture.image.getContext("2d")!;
      ctx.font = font;
      ctx.textBaseline = "middle";
      ctx.textAlign = "center";
      ctx.fillStyle = "#4c4944";
      ctx.fillText(label, 1024, 254, 2020);
      texture.colorSpace = T.SRGBColorSpace;
      texture.needsUpdate = true;
      tl.to(material.current, {
        opacity: 0.72,
        duration: 0.64,
        delay: 0.31,
      }).to(material.current, { opacity: 0, duration: 0.75, delay: 0.42 });
    });
    return () => {
      cancelled = true;
      tl.kill();
      texture.dispose();
    };
  }, [label, invalidate, texture]);
  return (
    <mesh position={[0, -0.16, -5]}>
      <planeGeometry args={[width, width / 4]} />
      <meshBasicMaterial
        ref={material}
        map={texture}
        fog={false}
        depthWrite={false}
        transparent
        opacity={0}
      />
    </mesh>
  );
}

function Cast({
  cursor,
  shot,
  turn,
  reduced,
  hold,
  onReady,
  onFail,
}: SceneProps) {
  const gltf = useGLTF(files, false, false);
  const { size, invalidate, gl, camera } = useThree();
  const cam = camera as T.PerspectiveCamera;
  const mobile = window.matchMedia(
    "(max-width:900px) and (orientation:portrait)",
  ).matches;
  const aspect = size.width / size.height;
  const base = Math.max(26.6, mobile ? 10.9 / aspect : 18 / aspect);
  const stock = useMemo(atelier, []);
  const shadow = useMemo(contactMap, []);
  const models = useMemo(
    () =>
      looks.map(({ id }, i) =>
        makeRig(gltf[0].scene, gltf[i + 1].scene, stock, id),
      ),
    [stock, ...gltf.map((g) => g.scene)],
  );
  const roots = useRef<T.Group[]>([]);
  const shadows = useRef<
    (T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial> | null)[]
  >([]);
  const motion = useRef({
    slot: cursor,
    angle: 0,
    turn: 0,
    y: -1.86,
    height: base,
    shift: 0,
    solo: 0,
    seconds: walkSeconds,
    gesture: 0,
    finish: 1,
  });
  const spacing = mobile ? (size.width >= 600 ? 0.375 : 0.474) : 0.253;
  const crossings = useRef(new Map<number, Crossing>());
  const origin = useRef<{ point: T.Vector3; angle: number }[]>([]);
  const selected = wrap(cursor);
  const prev = useRef(cursor);
  const prevShot = useRef(shot);
  const track = useRef<gsap.core.Timeline | null>(null);
  useLayoutEffect(() => {
    if (prevShot.current === shot && shot >= 0) track.current?.paused(hold);
  }, [hold, shot]);
  useEffect(() => {
    const canvas = gl.domElement;
    canvas.addEventListener("webglcontextlost", onFail);
    const id = requestAnimationFrame(onReady);
    return () => {
      cancelAnimationFrame(id);
      canvas.removeEventListener("webglcontextlost", onFail);
    };
  }, [gl, onFail, onReady]);
  useEffect(
    () => () => {
      models.forEach((m) => m.dispose());
      shadow.dispose();
      stock.dispose();
    },
    [models, shadow, stock],
  );
  useLayoutEffect(() => {
    const p = motion.current;
    const changed = prev.current !== cursor;
    const crossed = prevShot.current !== shot;
    const id = looks[selected].id;
    const hems: Record<string, number> = {
      nuit: -7.05,
      sable: -2.7,
      roselle: -3.89,
      ivoire: -2.37,
      terre: -6.49,
    };
    const low = hems[id];
    const [height, y, shift, angle] = [
      [base, -1.86, 0, 0],
      [base, -1.86, 0, 0],
      [7.75, 3.22, 0.185, -0.53],
      [7.4, 2.67, -0.193, 0.25],
      [8.3, -0.49, 0.19, -0.18],
      [6.84, low, -0.19, 0.32],
      [base, -1.86, 0, 0],
    ][shot + 1];
    const detail = shot > 0 && shot < 5;
    const values = {
      height: detail
        ? Math.max(height, (mobile ? 7.4 : 11.9) / aspect)
        : height,
      y: detail && mobile ? y - 0.75 : y,
      shift: mobile ? 0 : shift,
      angle,
      solo: shot < 0 ? 0 : 1,
      slot: cursor,
      gesture: detail ? (shot % 2 ? -0.48 : 0.54) : 0,
    };
    const tl = gsap.timeline({ onUpdate: invalidate });
    track.current = tl;
    const routes = crossings.current;
    routes.clear();
    if (reduced || !(changed || crossed)) {
      Object.assign(p, values, { seconds: walkSeconds, finish: 1 });
      invalidate();
    } else {
      origin.current = roots.current.map((root, i) => {
        models[i].capture();
        return { point: root.position.clone(), angle: root.rotation.y };
      });
      const dir = Math.sign(cursor - prev.current);
      const before = { ...p };
      p.finish = 0;
      if (changed) {
        const from = wrap(prev.current);
        for (const i of [selected, from]) {
          const incoming = i === selected;
          const start = origin.current[i];
          const end = mark(i, cursor, 0, base, aspect, spacing);
          const heading =
            T.MathUtils.euclideanModulo(start.angle + Math.PI, 2 * Math.PI) -
            Math.PI;
          routes.set(i, {
            start: start.point,
            incoming,
            walk: planWalk(
              models[i].pose,
              heading,
              end.angle,
              dir,
              mobile ? 0.82 : 1,
            ),
          });
        }
        p.seconds = 0;
        tl.to(
          p,
          { seconds: walkSeconds, duration: walkSeconds, ease: "none" },
          0,
        );
        tl.to(p, { ...values, duration: 1.53, ease: "sine.inOut" }, 0).to(
          p,
          { finish: 1, duration: 0.24, ease: "sine.inOut" },
          0,
        );
      } else {
        p.seconds = walkSeconds;
        const time =
          shot === -1 ? 1.47 : shot === 0 ? 2.18 : shot === 5 ? 2.27 : 1.88;
        // A single continuous move through a wider framing between macro
        // details. Logarithmic distance gives a smooth apparent zoom rate.
        const dolly = { progress: 0 };
        const between = detail && prevShot.current > 0 && prevShot.current < 5;
        const arc =
          shot === 0
            ? -0.56
            : shot === 5
              ? 0.92
              : shot === -1
                ? 0.16
                : shot % 2
                  ? -0.77
                  : 0.75;
        tl.to(dolly, {
          progress: 1,
          duration: time,
          ease: "none",
          onUpdate: () => {
            const t = dolly.progress,
              k = smooth(0, 1, t);
            const arch = Math.sin(Math.PI * t) ** 2;
            p.height = Math.exp(
              mix(Math.log(before.height), Math.log(values.height), k) +
                (between ? 0.49 : shot === 0 ? 0.065 : 0) * arch,
            );
            p.shift = mix(before.shift, values.shift, smooth(0.08, 0.97, t));
            p.angle = mix(before.angle, values.angle, k) + arch * arc;
            p.y = mix(before.y, values.y, smooth(0, 0.98, t)) + 0.115 * arch;
            p.gesture =
              mix(before.gesture, values.gesture, k) + 0.58 * arc * arch;
            p.solo = mix(before.solo, values.solo, smooth(0, 0.78, t));
            p.slot = mix(before.slot, values.slot, k);
            p.finish = smooth(0, 0.41, t);
          },
        });
        if (detail)
          tl.to(p, {
            height: values.height * 0.94,
            angle: angle + 0.105,
            gesture: values.gesture * 0.55,
            duration: 2.28,
            ease: "sine.inOut",
          });
      }
    }
    prev.current = cursor;
    prevShot.current = shot;
    return () => {
      tl.kill();
    };
  }, [cursor, shot, reduced, selected, base, aspect, mobile, invalidate]);
  useLayoutEffect(() => {
    const p = motion.current;
    const tween = gsap.to(p, {
      turn,
      duration: reduced ? 0 : 0.18,
      ease: "power2.out",
      onUpdate: invalidate,
    });
    return () => {
      tween.kill();
    };
  }, [turn, invalidate, reduced]);

  useFrame(({ scene }, delta) => {
    const p = motion.current;
    const pan = Math.sin(Math.PI * smooth(0, walkSeconds, p.seconds)) ** 2;
    const distance = (p.height + pan * 1.5) / rad;
    // Orbit the garment at a constant optical distance while dollying in.
    const yaw = -p.angle;
    cam.rotation.set(0, yaw, 0);
    cam.position.set(
      distance * Math.sin(yaw),
      p.y + pan * 0.14,
      distance * Math.cos(yaw),
    );
    cam.setViewOffset(
      size.width,
      size.height,
      -p.shift * size.width,
      0,
      size.width,
      size.height,
    );
    const depth = base / rad;
    const fog = scene.fog as T.Fog;
    fog.near = depth * 1.03;
    fog.far = depth * 2.31;
    for (let i = 0; i < models.length; i++) {
      const root = roots.current[i];
      const model = models[i];
      const route = crossings.current.get(i);
      const target = mark(
        i,
        route && p.seconds < walkSeconds ? cursor : p.slot,
        p.solo,
        base,
        aspect,
        spacing,
      );
      const fixed = rest(
        model.pose,
        target.angle + p.turn * (1 - target.weight),
      );
      let frame = fixed;
      root.position.copy(target.position);
      if (route && p.seconds < walkSeconds) {
        const { walk, incoming, start } = route;
        // The outgoing figure breaks the pose just ahead of the entrance.
        frame = walk.sample(
          incoming ? p.seconds : Math.min(walkSeconds, p.seconds * 1.14),
        );
        // First reframe the rail, then let the incoming model cover the
        // remaining distance solely through the planted steps.
        const slide = incoming
          ? smooth(0, 1.13, p.seconds)
          : smooth(0.12, 1.57, p.seconds);
        root.position
          .lerpVectors(start, target.position, slide)
          .add(frame.position)
          .addScaledVector(walk.destination, -slide);
        if (incoming) frame.heading += p.turn * smooth(0.48, 1.31, p.seconds);
      } else if (p.finish < 1 && origin.current[i]) {
        const initial = origin.current[i];
        root.position.lerp(initial.point, 1 - p.finish);
        frame.heading = mix(initial.angle, frame.heading, p.finish);
      }
      root.visible =
        root.position.z > (-base / rad) * 1.32 &&
        Math.abs(root.position.x) <
          (distance - root.position.z) * aspect * rad * 0.5 + 5;
      root.rotation.y = frame.heading;
      if (!root.visible) continue;
      const dt = reduced ? 0 : Math.min(0.1, delta);
      const settling = model.apply(
        frame,
        dt,
        p.finish,
        p.gesture * (1 - target.weight),
      );
      if (settling && !reduced) invalidate();
      // The cast shadow and each shoe contact stay horizontal in screen
      // space as the feet lift and as the camera circles.
      const relative = frame.heading - yaw;
      for (let j = 0; j < 4; j++) {
        const plane = shadows.current[i * 4 + j];
        if (!plane) continue;
        plane.rotation.y = -relative;
        if (j >= 2) {
          const shoe = model.contact[j - 2];
          plane.position.set(shoe.x, -10.04, shoe.z);
          plane.material.opacity =
            0.92 * Math.exp(-model.clearance[j - 2] * 2.8);
        }
      }
    }
  });
  return (
    <>
      {shot === 0 && (
        <Title label={looks[selected].name} width={base * aspect * 0.92} />
      )}
      {models.map(({ group }, i) => (
        <group
          key={i}
          ref={(n) => {
            if (n) roots.current[i] = n;
          }}
        >
          <primitive object={group} />
          {[
            [0, 8.2, 1.03, 0.91],
            [0, 4.4, 0.42, 0.78],
            [-0.43, 1.64, 0.2, 0.99],
            [0.5, 1.6, 0.18, 0.84],
          ].map(([x, w, h, opacity], j) => (
            <mesh
              key={j}
              ref={(n) => {
                shadows.current[i * 4 + j] = n as T.Mesh<
                  T.PlaneGeometry,
                  T.MeshBasicMaterial
                > | null;
              }}
              position={[x, -10.04 + (j === 2 ? -0.13 : 0), 0.08]}
              rotation={[0, 0, 0]}
            >
              <planeGeometry args={[w, h]} />
              <meshBasicMaterial
                transparent
                depthWrite={false}
                map={shadow}
                opacity={opacity}
              />
            </mesh>
          ))}
        </group>
      ))}
    </>
  );
}

export default function Runway(props: SceneProps) {
  return (
    <Canvas
      dpr={[1, 1.55]}
      frameloop="demand"
      gl={{
        antialias: true,
        alpha: false,
        toneMapping: T.NoToneMapping,
        powerPreference: "high-performance",
      }}
      camera={{ position: [0, -1.86, 66], fov: 22, near: 0.5, far: 400 }}
    >
      <color attach="background" args={["#fcfbf9"]} />
      <fog attach="fog" args={["#fcfbf9", 70, 160]} />
      <Suspense fallback={null}>
        <Lighting />
        <Cast {...props} />
      </Suspense>
    </Canvas>
  );
}
