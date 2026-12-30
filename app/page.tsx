"use client";
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { looks, wrap, pad } from "../components/catalog";
import {
  ShoppingPanel,
  type Panel,
  type Line,
} from "../components/ShoppingPanel";
import { ShopHeader, ShopFooter } from "../components/ShopChrome";
import { Viewer } from "../components/Viewer";
import { detectWebgl2, noopSubscribe } from "../components/viewerZoom";

const storeListeners = new Set<() => void>();
const storeCache = new Map<string, { raw: string | null; value: unknown }>();

function subscribeStore(cb: () => void) {
  storeListeners.add(cb);
  const onStorage = () => cb();
  window.addEventListener("storage", onStorage);
  return () => {
    storeListeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

function readStore<T>(key: string, initial: T): T {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(key);
  } catch {
    return initial;
  }
  const cached = storeCache.get(key);
  if (cached && cached.raw === raw) return cached.value as T;
  if (!raw) {
    storeCache.set(key, { raw, value: initial });
    return initial;
  }
  try {
    const parsed = JSON.parse(raw) as T;
    storeCache.set(key, { raw, value: parsed });
    return parsed;
  } catch {
    storeCache.set(key, { raw, value: initial });
    return initial;
  }
}

function useStore<T>(key: string, initial: T) {
  const value = useSyncExternalStore(
    subscribeStore,
    () => readStore(key, initial),
    () => initial,
  );
  const setValue = useCallback(
    (update: T | ((prev: T) => T)) => {
      const current = readStore(key, initial);
      const next =
        typeof update === "function"
          ? (update as (prev: T) => T)(current)
          : update;
      try {
        const raw = JSON.stringify(next);
        localStorage.setItem(key, raw);
        storeCache.set(key, { raw, value: next });
      } catch {
        storeCache.set(key, { raw: null, value: next });
      }
      storeListeners.forEach((cb) => cb());
    },
    [key, initial],
  );
  return [value, setValue] as const;
}

const EMPTY_BAG: Line[] = [];
const EMPTY_SAVED: number[] = [];

function subscribeReducedMotion(cb: () => void) {
  const query = matchMedia("(prefers-reduced-motion: reduce)");
  query.addEventListener("change", cb);
  return () => query.removeEventListener("change", cb);
}

export default function Home() {
  const [rotationReset, resetRotation] = useState(0);
  const [ready, setReady] = useState(false);
  const webglSupported = useSyncExternalStore(
    noopSubscribe,
    detectWebgl2,
    () => null,
  );
  const effectiveReady = ready || webglSupported === false;
  const [cursor, setCursor] = useState(2);
  const [shot, setShot] = useState(-1);
  const [paused, pause] = useState(false);
  const reduced = useSyncExternalStore(
    subscribeReducedMotion,
    () => matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false,
  );
  const [panel, open] = useState<Panel>(null);
  const [sizing, showSizes] = useState(false);
  const [size, setSize] = useState("");
  const [pending, askSize] = useState(false);
  const [bag, setBag] = useStore<Line[]>("velorne.bag", EMPTY_BAG);
  const [saved, setSaved] = useStore<number[]>("velorne.saved", EMPTY_SAVED);

  const sizeMenu = useRef<HTMLDivElement>(null);
  const sizeButton = useRef<HTMLButtonElement>(null);
  const index = wrap(cursor);
  const look = looks[index];
  const detail = shot > 0 && shot < 5;
  const story = shot >= 0;
  const count = bag.reduce((a, l) => a + l.qty, 0);
  const effectivePaused = paused || (reduced && story);

  const move = useCallback((n: number) => {
    setShot(-1);
    setCursor((c) => c + n);
    setSize("");
    open(null);
    showSizes(false);
    askSize(false);
  }, []);

  const play = useCallback(() => {
    setShot(reduced ? 1 : 0);
    pause(reduced);
    showSizes(false);
  }, [reduced]);

  const step = useCallback((dir: number) => {
    pause(true);
    setShot((s) => (s <= 1 && dir < 0 ? -1 : Math.min(5, s + dir)));
  }, []);

  const save = useCallback(
    (i: number) => {
      setSaved((items) =>
        items.includes(i) ? items.filter((j) => j !== i) : [...items, i],
      );
    },
    [setSaved],
  );

  const add = useCallback(
    (chosen: string) => {
      if (!chosen) {
        askSize(true);
        showSizes(true);
        sizeButton.current?.focus();
        return;
      }
      setBag((items) =>
        items.some((l) => l.index === index && l.size === chosen)
          ? items.map((l) =>
              l.index === index && l.size === chosen
                ? { ...l, qty: l.qty + 1 }
                : l,
            )
          : [...items, { index, size: chosen, qty: 1 }],
      );
      open("Shopping bag");
      showSizes(false);
      askSize(false);
    },
    [index, setBag],
  );

  useEffect(() => {
    if (
      !effectiveReady ||
      effectivePaused ||
      panel ||
      sizing ||
      shot < 0 ||
      shot === 5
    )
      return;
    const timer = setTimeout(
      () => setShot((s) => Math.min(5, s + 1)),
      shot === 0 ? 2250 : 4250,
    );
    return () => clearTimeout(timer);
  }, [effectiveReady, shot, effectivePaused, panel, sizing]);

  useEffect(() => {
    if (!panel && sizing) sizeButton.current?.focus({ preventScroll: true });
  }, [panel, sizing]);

  const handleKeyDown = useEffectEvent((e: KeyboardEvent) => {
    if (
      panel ||
      !effectiveReady ||
      e.defaultPrevented ||
      e.isComposing ||
      e.altKey ||
      e.ctrlKey ||
      e.metaKey ||
      e.repeat
    )
      return;
    const target = e.target as HTMLElement;
    if (target.closest("input,textarea,select,[contenteditable],dialog"))
      return;
    const help = document.getElementById("shortcuts");
    if (help?.matches(":popover-open")) return;
    if (e.key === "Escape") {
      if (sizing) {
        showSizes(false);
        askSize(false);
        sizeButton.current?.focus();
      } else setShot(-1);
      return;
    }
    if (sizing) return;
    const key = e.key.toLowerCase();
    const nativeAction = target.closest("button:focus-visible,a");
    if (key === "arrowleft" || key === "arrowright") {
      if (target.closest('[role="slider"]')) return;
      move(key === "arrowleft" ? -1 : 1);
    } else if (key === "r") resetRotation((n) => n + 1);
    else if (key === "c") open("Collection");
    else if (key === "b") open("Shopping bag");
    else if (key === "enter" && !story && !nativeAction) play();
    else if (key === " " && story && shot < 5 && !nativeAction)
      pause((p) => !p);
    else return;
    e.preventDefault();
  });

  useEffect(() => {
    const outside = (e: PointerEvent) => {
      if (!sizeMenu.current?.contains(e.target as Node)) {
        showSizes(false);
        askSize(false);
      }
    };
    window.addEventListener("pointerdown", outside);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("pointerdown", outside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  return (
    <main className={"shop " + (detail ? "detail" : "")}>
      <Viewer
        rotationReset={rotationReset}
        cursor={cursor}
        shot={shot}
        reduced={reduced}
        hold={effectivePaused || !!panel || sizing}
        move={move}
        play={play}
        ready={effectiveReady}
        setReady={setReady}
        onInteract={() => {
          if (story && shot < 5) pause(true);
        }}
      />
      <ShopHeader
        index={index}
        savedCount={saved.length}
        bagCount={count}
        open={open}
        move={move}
      />
      {detail && (
        <article
          className={"chapter " + (shot % 2 ? "" : "right")}
          key={shot}
          aria-live="polite"
        >
          <p className="tag">Detail &nbsp; {pad(shot)} / 04</p>
          <h1>{look.story[shot - 1][0]}</h1>
          <p>{look.story[shot - 1][1]}</p>
          <p className="spec">
            {look.color} · {look.fabric}
          </p>
        </article>
      )}
      <ShopFooter
        index={index}
        look={look}
        shot={shot}
        story={story}
        ready={effectiveReady}
        paused={effectivePaused}
        sizing={sizing}
        size={size}
        pending={pending}
        sizeMenu={sizeMenu}
        sizeButton={sizeButton}
        move={move}
        step={step}
        play={play}
        pause={pause}
        setShot={setShot}
        open={open}
        showSizes={showSizes}
        askSize={askSize}
        setSize={setSize}
        add={add}
      />
      <ShoppingPanel
        panel={panel}
        open={open}
        move={move}
        saved={saved}
        save={save}
        index={index}
        size={size}
        add={add}
        showSizes={showSizes}
        bag={bag}
        setBag={setBag}
      />
    </main>
  );
}
