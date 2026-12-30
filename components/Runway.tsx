"use client";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  Environment,
  Lightformer,
  useGLTF,
  useProgress,
} from "@react-three/drei";
import gsap from "gsap";
import * as T from "three";
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { looks, wrap, type SceneProps } from "./catalog";
import { atelier, contactMap } from "./materials";
import { makeRig } from "./rig";
import { walkSeconds, type Turn } from "./gait";
import {
  advanceRunwayFrame,
  files,
  scheduleShotTransition,
  SHADOW_PLANES,
  type Crossing,
  type MotionState,
} from "./runwayMotion";

gsap.ticker.lagSmoothing(0);
useGLTF.preload(files, false, false);

function Lighting() {
  return (
    <>
      <hemisphereLight args={["#fffaf6", "#e3e4eb", 1.38]} />
      <directionalLight
        position={[-5, 8, 5]}
        intensity={1.65}
        color="#fffaf4"
      />
      <directionalLight position={[4, 6, -4]} intensity={1.45} color="#f5f7fc" />
      <directionalLight position={[0, 3, -6]} intensity={0.45} color="#ffffff" />
      <Environment frames={1} resolution={256}>
        <Lightformer
          form="rect"
          intensity={4.2}
          position={[-4, 4, 3]}
          rotation={[0, Math.PI / 3, 0]}
          scale={[2.2, 8.5, 1]}
        />
        <Lightformer
          form="rect"
          intensity={3.0}
          position={[4, 2, 2]}
          rotation={[0, -Math.PI / 3, 0]}
          scale={[1.6, 7.5, 1]}
        />
        <Lightformer
          form="rect"
          intensity={4.2}
          position={[1, 5, -3]}
          scale={[7.5, 2.2, 1]}
        />
        <Lightformer
          form="rect"
          intensity={2.2}
          position={[0, 6, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[5.5, 3.2, 1]}
        />
        <Lightformer
          form="rect"
          intensity={1.6}
          position={[0, 1.5, 5]}
          rotation={[0, Math.PI, 0]}
          scale={[6, 4, 1]}
        />
      </Environment>
    </>
  );
}

function Title({ width, label }: { width: number; label: string }) {
  const material = useRef<T.MeshBasicMaterial>(null!);
  const { invalidate, gl } = useThree();
  const texture = useMemo(() => {
    if (typeof document === "undefined") return null;
    const canvas = document.createElement("canvas");
    canvas.width = 2048;
    canvas.height = 512;
    const tex = new T.CanvasTexture(canvas);
    tex.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
    return tex;
  }, [gl]);
  useEffect(() => {
    if (!texture) return;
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
        duration: 0.56,
        delay: 0.24,
        ease: "power2.out",
      }).to(material.current, {
        opacity: 0,
        duration: 0.72,
        delay: 0.52,
        ease: "power2.inOut",
      });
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
        map={texture ?? undefined}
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
  zoom = 1,
  reduced,
  hold,
  onReady,
  onFail,
}: SceneProps & { zoom?: number }) {
  const gltf = useGLTF(files, false, false);
  const { size, invalidate, gl, camera } = useThree();
  const cam = camera as T.PerspectiveCamera;
  const mobile =
    typeof window !== "undefined" &&
    window.matchMedia("(max-width:900px) and (orientation:portrait)").matches;
  const aspect = size.width / size.height;
  const base = Math.max(26.6, mobile ? 10.9 / aspect : 18 / aspect);
  const maxAniso = useMemo(() => gl.capabilities.getMaxAnisotropy(), [gl]);
  const stock = useMemo(() => atelier(maxAniso), [maxAniso]);
  const shadow = useMemo(contactMap, []);
  const models = useMemo(
    () =>
      looks.map(({ id }, i) =>
        makeRig(gltf[0].scene, gltf[i + 1].scene, stock, id),
      ),
    [gltf, stock],
  );
  const roots = useRef<T.Group[]>([]);
  const shadows = useRef<
    (T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial> | null)[]
  >([]);
  const pointerTarget = useRef({ x: 0, y: 0 });
  const pointerSmooth = useRef({ x: 0, y: 0 });
  const onReadyRef = useRef(onReady);
  const onFailRef = useRef(onFail);
  const motion = useRef<MotionState>({
    slot: cursor,
    angle: 0,
    pitch: 0,
    turn: 0,
    zoom: 1,
    y: -1.86,
    height: base,
    shift: 0,
    solo: 0,
    seconds: walkSeconds,
    turnTime: 0,
    gesture: 0,
    finish: 1,
    panDir: 1,
    breathTime: 0,
  });
  const spacing = mobile ? (size.width >= 600 ? 0.375 : 0.474) : 0.253;
  const crossings = useRef(new Map<number, Crossing>());
  const storyTurn = useRef<Turn | null>(null);
  const origin = useRef<{ point: T.Vector3; angle: number }[]>([]);
  const selected = wrap(cursor);
  const prev = useRef(cursor);
  const prevShot = useRef(shot);
  const track = useRef<gsap.core.Timeline | null>(null);
  const needsSnap = useRef(false);

  useEffect(() => {
    onReadyRef.current = onReady;
    onFailRef.current = onFail;
  }, [onReady, onFail]);

  useLayoutEffect(() => {
    if (prevShot.current === shot && shot >= 0) track.current?.paused(hold);
  }, [hold, shot]);

  useEffect(() => {
    const canvas = gl.domElement;
    const handleContextLost = () => onFailRef.current();
    canvas.addEventListener("webglcontextlost", handleContextLost);
    const id = requestAnimationFrame(() => onReadyRef.current());
    const onPointer = (e: PointerEvent) => {
      if (reduced || e.pointerType === "touch") return;
      pointerTarget.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointerTarget.current.y = (e.clientY / window.innerHeight) * 2 - 1;
      invalidate();
    };
    const onLeave = () => {
      pointerTarget.current.x = 0;
      pointerTarget.current.y = 0;
      invalidate();
    };
    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(id);
      canvas.removeEventListener("webglcontextlost", handleContextLost);
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("pointerleave", onLeave);
    };
  }, [gl, reduced, invalidate]);

  useEffect(
    () => () => {
      models.forEach((m) => m.dispose());
      shadow.dispose();
      stock.dispose();
    },
    [models, shadow, stock],
  );

  useLayoutEffect(() => {
    needsSnap.current = reduced;
    const result = scheduleShotTransition({
      p: motion.current,
      cursor,
      prevCursor: prev.current,
      shot,
      prevShot: prevShot.current,
      reduced,
      selected,
      base,
      aspect,
      mobile,
      spacing,
      models,
      roots: roots.current,
      routes: crossings.current,
      invalidate,
    });
    track.current = result.tl;
    origin.current = result.origin;
    storyTurn.current = result.storyTurn;
    prev.current = cursor;
    prevShot.current = shot;
    return () => {
      result.tl.kill();
    };
  }, [
    cursor,
    shot,
    reduced,
    selected,
    base,
    aspect,
    mobile,
    spacing,
    models,
    invalidate,
  ]);

  useLayoutEffect(() => {
    const tween = gsap.to(motion.current, {
      turn,
      duration: reduced ? 0 : 0.24,
      ease: "power3.out",
      onUpdate: invalidate,
    });
    return () => {
      tween.kill();
    };
  }, [turn, invalidate, reduced]);

  useLayoutEffect(() => {
    const tween = gsap.to(motion.current, {
      zoom,
      duration: reduced ? 0 : 0.34,
      ease: "power3.out",
      onUpdate: invalidate,
    });
    return () => {
      tween.kill();
    };
  }, [zoom, invalidate, reduced]);

  useFrame(({ scene }, delta) => {
    const snap = needsSnap.current;
    needsSnap.current = false;
    advanceRunwayFrame({
      p: motion.current,
      scene,
      cam,
      size,
      delta,
      cursor,
      shot,
      selected,
      base,
      aspect,
      spacing,
      reduced,
      hold,
      snap,
      ps: pointerSmooth.current,
      pt: pointerTarget.current,
      models,
      roots: roots.current,
      shadows: shadows.current,
      routes: crossings.current,
      activeTurn: storyTurn.current,
      origin: origin.current,
      invalidate,
    });
  });

  return (
    <>
      {shot === 0 && (
        <Title label={looks[selected].name} width={base * aspect * 0.92} />
      )}
      {models.map(({ group }, i) => (
        <group
          key={looks[i].id}
          ref={(n) => {
            if (n) roots.current[i] = n;
          }}
        >
          <primitive object={group} />
          {SHADOW_PLANES.map((sp, j) => (
            <mesh
              key={sp.id}
              ref={(n) => {
                shadows.current[i * 4 + j] = n as T.Mesh<
                  T.PlaneGeometry,
                  T.MeshBasicMaterial
                > | null;
              }}
              position={[sp.x, -10.04 + sp.dy, 0.08]}
              rotation={[0, 0, 0]}
            >
              <planeGeometry args={[sp.w, sp.h]} />
              <meshBasicMaterial
                transparent
                depthWrite={false}
                map={shadow}
                opacity={sp.opacity}
              />
            </mesh>
          ))}
        </group>
      ))}
    </>
  );
}

export default function Runway({
  onProgress,
  zoom = 1,
  ...props
}: SceneProps & { onProgress: (n: number) => void; zoom?: number }) {
  useEffect(() => {
    const unsubscribe = useProgress.subscribe((state) => {
      onProgress(state.progress);
    });
    return unsubscribe;
  }, [onProgress]);

  return (
    <Canvas
      dpr={[1, 2]}
      frameloop="demand"
      gl={{
        antialias: true,
        alpha: false,
        toneMapping: T.NeutralToneMapping,
        toneMappingExposure: 1.02,
        powerPreference: "high-performance",
      }}
      camera={{ position: [0, -1.86, 66], fov: 22, near: 0.5, far: 400 }}
    >
      <color attach="background" args={["#fcfbf9"]} />
      <fog attach="fog" args={["#fcfbf9", 70, 160]} />
      <Suspense fallback={null}>
        <Lighting />
        <Cast {...props} zoom={zoom} />
      </Suspense>
    </Canvas>
  );
}
