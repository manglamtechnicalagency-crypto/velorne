import { useRef, useEffect, type Dispatch, type SetStateAction } from "react";
import { X, ArrowRight } from "lucide-react";
import { looks } from "./catalog";
import {
  BagView,
  CheckoutView,
  CollectionView,
  ProductDetailsView,
  SizeGuideView,
} from "./ShoppingPanelViews";

export type Panel =
  | "Collection"
  | "Saved"
  | "Shopping bag"
  | "Product details"
  | "Size guide"
  | "Checkout"
  | "Order complete"
  | null;
export type Line = { index: number; size: string; qty: number };

type Props = {
  panel: Panel;
  open: (p: Panel) => void;
  index: number;
  size: string;
  showSizes: (v: boolean) => void;
  saved: number[];
  save: (i: number) => void;
  move: (n: number) => void;
  add: (size: string) => void;
  bag: Line[];
  setBag: Dispatch<SetStateAction<Line[]>>;
};

export function ShoppingPanel({
  panel,
  open,
  move,
  saved,
  save,
  index,
  size,
  add,
  showSizes,
  bag,
  setBag,
}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const total = bag.reduce((a, l) => a + looks[l.index].price * l.qty, 0);

  function quantity(i: number, delta: number) {
    setBag((lines) =>
      lines
        .map((l, j) => (j === i ? { ...l, qty: l.qty + delta } : l))
        .filter((l) => l.qty > 0),
    );
  }

  useEffect(() => {
    const el = dialog.current;
    if (panel) {
      if (!el?.open) el?.showModal();
      else
        el.querySelector<HTMLButtonElement>(".panel-head button")?.focus({
          preventScroll: true,
        });
      el?.scrollTo(0, 0);
    } else el?.close();
  }, [panel]);

  useEffect(() => {
    const el = dialog.current;
    if (!el || !panel) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.repeat ||
        (e.target as HTMLElement).closest(
          "input, textarea, select, [contenteditable]",
        )
      )
        return;
      const key = e.key.toLowerCase();
      if (
        (panel === "Shopping bag" && key === "b") ||
        (panel === "Collection" && key === "c")
      ) {
        e.preventDefault();
        open(null);
      }
    };
    const onClick = (e: MouseEvent) => {
      if (e.target === el && e.clientX < el.getBoundingClientRect().left)
        open(null);
    };
    el.addEventListener("keydown", onKeyDown);
    el.addEventListener("click", onClick);
    return () => {
      el.removeEventListener("keydown", onKeyDown);
      el.removeEventListener("click", onClick);
    };
  }, [panel, open]);

  return (
    <dialog
      ref={dialog}
      onCancel={(e) => {
        e.preventDefault();
        open(null);
      }}
      aria-labelledby="panel-title"
    >
      <div className="panel-head">
        <h2 id="panel-title">{panel}</h2>
        <button type="button" aria-label="Close" onClick={() => open(null)}>
          <X size={22} />
        </button>
      </div>
      <div className="panel-body">
        {(panel === "Collection" || panel === "Saved") && (
          <CollectionView
            panel={panel}
            saved={saved}
            index={index}
            open={open}
            move={move}
            save={save}
          />
        )}
        {panel === "Product details" && (
          <ProductDetailsView
            index={index}
            saved={saved}
            size={size}
            save={save}
            open={open}
            add={add}
          />
        )}
        {panel === "Size guide" && (
          <SizeGuideView open={open} showSizes={showSizes} />
        )}
        {panel === "Shopping bag" && (
          <BagView bag={bag} total={total} quantity={quantity} open={open} />
        )}
        {panel === "Checkout" && (
          <CheckoutView
            total={total}
            open={open}
            onSubmitOrder={() => {
              setBag([]);
              open("Order complete");
            }}
          />
        )}
        {panel === "Order complete" && (
          <>
            <p>Demo order complete. Nothing was charged or shipped.</p>
            <button type="button" className="dark" onClick={() => open(null)}>
              Return to collection <ArrowRight />
            </button>
          </>
        )}
      </div>
    </dialog>
  );
}
