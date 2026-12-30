"use client";
import dynamic from "next/dynamic";
import {
  Component,
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
  type RefObject,
} from "react";
import { looks, wrap, type SceneProps } from "./catalog";
import { ModelHitArea, ViewControls } from "./ViewerControls";
import { clampZoom, detectWebgl2, noopSubscribe } from "./viewerZoom";

const Runway = dynamic(() => import("./Runway"), { ssr: false });

class Boundary extends Component<
  { children: ReactNode; onFail: () => void },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onFail();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function useViewState(
  viewKey: string,
  hitRef: RefObject<HTMLDivElement | null>,
  enabled: boolean,
  onInteract?: () => void,
) {
  const [view, setView] = useState({ key: viewKey, turn: 0, zoom: 1 });
  const turn = view.key === viewKey ? view.turn : 0;
  const zoom = view.key === viewKey ? view.zoom : 1;

  const setTurn = useCallback(
    (next: number | ((prev: number) => number)) => {
      setView((prev) => {
        const cur =
          prev.key === viewKey ? prev : { key: viewKey, turn: 0, zoom: 1 };
        const value = typeof next === "function" ? next(cur.turn) : next;
        return { ...cur, turn: value };
      });
    },
    [viewKey],
  );

  const setZoom = useCallback(
    (next: number | ((prev: number) => number)) => {
      setView((prev) => {
        const cur =
          prev.key === viewKey ? prev : { key: viewKey, turn: 0, zoom: 1 };
        const value = typeof next === "function" ? next(cur.zoom) : next;
        return { ...cur, zoom: value };
      });
    },
    [viewKey],
  );

  const resetView = useCallback(() => {
    setView({ key: viewKey, turn: 0, zoom: 1 });
  }, [viewKey]);

  useEffect(() => {
    const el = hitRef.current;
    if (!el || !enabled) return;
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) < 1) return;
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.1 : 1 / 1.1;
      setZoom((z) => clampZoom(z * factor));
      onInteract?.();
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [hitRef, enabled, onInteract, setZoom]);

  return { turn, zoom, setTurn, setZoom, resetView };
}

function StillsFallback({
  cursor,
  shot,
  full,
  lookName,
}: {
  cursor: number;
  shot: number;
  full: boolean;
  lookName: string;
}) {
  return (
    <div
      className={
        "stills " + (full || shot === 0 ? "" : "closeup frame-" + shot)
      }
    >
      {shot === 0 && <div className="title-card">{lookName}</div>}
      {[-2, -1, 0, 1, 2].map(
        (n) =>
          (shot < 0 || n === 0) && (
            <img
              alt=""
              key={n}
              className={"still s" + (n + 2)}
              src={"/stills/" + looks[wrap(cursor + n)].id + ".webp"}
            />
          ),
      )}
    </div>
  );
}

function LoadingOverlay({
  ready,
  progress,
}: {
  ready: boolean;
  progress: number;
}) {
  return (
    <div className={"loading" + (ready ? " loaded" : "")} aria-hidden={ready}>
      <span className="logo">VÉLORNE</span>
      <div
        className="hairline"
        role="progressbar"
        aria-label="Loading collection"
        aria-valuenow={ready ? 100 : Math.round(progress * 0.96)}
      >
        <i
          style={{
            transform: "scaleX(" + (ready ? 1 : progress * 0.0096) + ")",
          }}
        />
      </div>
      <span role="status">Loading collection</span>
    </div>
  );
}

function LineupTargets({
  cursor,
  move,
}: {
  cursor: number;
  move: (n: number) => void;
}) {
  return (
    <>
      {[-2, -1, 1, 2].map((n) => (
        <button
          type="button"
          key={n}
          className={"target s" + (n + 2)}
          aria-label={"Select " + looks[wrap(cursor + n)].name}
          onClick={() => move(n)}
        />
      ))}
    </>
  );
}

type Props = Omit<SceneProps, "onReady" | "onFail" | "turn"> & {
  rotationReset: number;
  move: (n: number) => void;
  play: () => void;
  onInteract?: () => void;
  ready: boolean;
  setReady: (v: boolean) => void;
};

function deriveViewerFlags(
  supported: boolean | null,
  lost: boolean,
  ready: boolean,
  shot: number,
  turn: number,
  zoom: number,
) {
  const webgl = supported === null ? null : supported && !lost;
  const effectiveReady = ready || webgl === false;
  const full = shot < 0 || shot === 5;
  const detail = shot > 0 && shot < 5;
  const interactive = effectiveReady && webgl === true && (full || detail);
  const modified = Math.abs(turn) > 0.005 || Math.abs(zoom - 1) > 0.01;
  return { webgl, effectiveReady, full, detail, interactive, modified };
}

function SceneLayer({
  webgl,
  effectiveReady,
  cursor,
  shot,
  reduced,
  turn,
  zoom,
  hold,
  full,
  lookName,
  fail,
  loaded,
  setProgress,
}: {
  webgl: boolean | null;
  effectiveReady: boolean;
  cursor: number;
  shot: number;
  reduced: boolean;
  turn: number;
  zoom: number;
  hold: boolean;
  full: boolean;
  lookName: string;
  fail: () => void;
  loaded: () => void;
  setProgress: (n: number) => void;
}) {
  const className = effectiveReady ? "scene visible-scene" : "scene";
  return (
    <div className={className} aria-hidden>
      {webgl === true ? (
        <Boundary onFail={fail}>
          <Runway
            cursor={cursor}
            shot={shot}
            reduced={reduced}
            turn={turn}
            zoom={zoom}
            hold={hold}
            onFail={fail}
            onReady={loaded}
            onProgress={setProgress}
          />
        </Boundary>
      ) : webgl === false ? (
        <StillsFallback
          cursor={cursor}
          shot={shot}
          full={full}
          lookName={lookName}
        />
      ) : null}
    </div>
  );
}

export function Viewer({
  hold,
  rotationReset,
  cursor,
  shot,
  reduced,
  move,
  play,
  onInteract,
  ready,
  setReady,
}: Props) {
  const supported = useSyncExternalStore(
    noopSubscribe,
    detectWebgl2,
    () => null,
  );
  const [lost, setLost] = useState(false);
  const [progress, setProgress] = useState(0);
  const hitRef = useRef<HTMLDivElement>(null);

  const viewKey = `${cursor}:${shot}:${rotationReset}`;
  const isWheelEnabled = ready && supported === true && !lost;
  const { turn, zoom, setTurn, setZoom, resetView } = useViewState(
    viewKey,
    hitRef,
    isWheelEnabled,
    onInteract,
  );

  const fail = useCallback(() => {
    setLost(true);
    setReady(true);
  }, [setReady]);
  const loaded = useCallback(() => setReady(true), [setReady]);

  const look = looks[wrap(cursor)];
  const flags = deriveViewerFlags(supported, lost, ready, shot, turn, zoom);
  const showTargets = flags.effectiveReady && shot === -1;
  const showStaticLabel = flags.webgl === false && flags.full;

  return (
    <>
      <SceneLayer
        webgl={flags.webgl}
        effectiveReady={flags.effectiveReady}
        cursor={cursor}
        shot={shot}
        reduced={reduced}
        turn={turn}
        zoom={zoom}
        hold={hold}
        full={flags.full}
        lookName={look.name}
        fail={fail}
        loaded={loaded}
        setProgress={setProgress}
      />
      <LoadingOverlay ready={flags.effectiveReady} progress={progress} />
      {showTargets && <LineupTargets cursor={cursor} move={move} />}
      {flags.interactive && (
        <>
          <ModelHitArea
            hitRef={hitRef}
            name={look.name}
            detail={flags.detail}
            full={flags.full}
            shot={shot}
            turn={turn}
            zoom={zoom}
            setTurn={setTurn}
            setZoom={setZoom}
            resetView={resetView}
            play={play}
            onInteract={onInteract}
          />
          <ViewControls
            detail={flags.detail}
            turn={turn}
            zoom={zoom}
            modified={flags.modified}
            setTurn={setTurn}
            setZoom={setZoom}
            resetView={resetView}
            onInteract={onInteract}
          />
        </>
      )}
      {showStaticLabel && <span className="rotate static">Still view</span>}
    </>
  );
}
