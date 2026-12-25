import { useRef, useEffect, type Dispatch, type SetStateAction } from "react";
import { X, Heart, Plus, Minus, ArrowRight } from "lucide-react";
import { looks, sizes, wrap } from "./catalog";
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
  const look = looks[index];
  const count = bag.length;
  const total = bag.reduce((a, l) => a + looks[l.index].price * l.qty, 0);
  function quantity(i: number, delta: number) {
    setBag((lines) =>
      lines
        .map((l, j) => (j === i ? { ...l, qty: l.qty + delta } : l))
        .filter((l) => l.qty > 0),
    );
  }
  useEffect(() => {
    if (panel) {
      const el = dialog.current;
      if (!el?.open) el?.showModal();
      else
        el.querySelector<HTMLButtonElement>(".panel-head button")?.focus({
          preventScroll: true,
        });
      dialog.current?.scrollTo(0, 0);
    } else dialog.current?.close();
  }, [panel]);
  return (
    <dialog
      ref={dialog}
      onKeyDown={(e) => {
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
      }}
      onCancel={(e) => {
        e.preventDefault();
        open(null);
      }}
      onClick={(e) => {
        if (
          e.target === dialog.current &&
          e.clientX < dialog.current.getBoundingClientRect().left
        )
          open(null);
      }}
      aria-labelledby="panel-title"
    >
      <div className="panel-head">
        <h2 id="panel-title">{panel}</h2>
        <button aria-label="Close" onClick={() => open(null)}>
          <X size={22} />
        </button>
      </div>
      <div className="panel-body">
        {(panel === "Collection" || panel === "Saved") && (
          <>
            {panel === "Saved" && !saved.length && (
              <div className="empty">
                <p>Use the heart icon in Collection to save looks here.</p>
                <button className="dark" onClick={() => open("Collection")}>
                  Browse collection <ArrowRight />
                </button>
              </div>
            )}
            {looks.map(
              (item, i) =>
                (panel === "Collection" || saved.includes(i)) && (
                  <div className="row" key={i}>
                    <button
                      className="item"
                      onClick={() => move(wrap(i - index + 2) - 2)}
                    >
                      <div className="thumbnail">
                        <img src={"/stills/" + item.id + ".webp"} alt="" />
                      </div>
                      <div>
                        <span>{item.name}</span>
                        <p>{item.color}</p>${item.price}
                        <small className="fabric">
                          <i style={{ backgroundColor: item.swatch }} />
                          {item.fabric}
                        </small>
                      </div>
                    </button>
                    <button
                      aria-pressed={saved.includes(i)}
                      aria-label={"Save " + item.name}
                      onClick={() => save(i)}
                    >
                      <Heart
                        fill={saved.includes(i) ? "currentColor" : "none"}
                        size={19}
                      />
                    </button>
                  </div>
                ),
            )}
          </>
        )}
        {panel === "Product details" && (
          <>
            <div className="portrait">
              <img alt={look.name} src={"/stills/" + look.id + ".webp"} />
            </div>
            <div className="flex justify-between items-center">
              <h3>{look.name}</h3>
              <button
                aria-pressed={saved.includes(index)}
                aria-label="Save this look"
                onClick={() => save(index)}
              >
                <Heart
                  fill={saved.includes(index) ? "currentColor" : "none"}
                  size={21}
                />
              </button>
            </div>
            <p>
              {look.color} · ${look.price}
            </p>
            <p>{look.cut}</p>
            <p>{look.composition}. Dry clean only.</p>
            <button className="underline" onClick={() => open("Size guide")}>
              Size guide
            </button>
            <button
              className="dark"
              onClick={() => {
                open(null);
                add(size);
              }}
            >
              Add to bag <Plus />
            </button>
          </>
        )}
        {panel === "Size guide" && (
          <>
            <p>
              Body measurements in centimetres. For two-piece sets, choose the
              size that fits your largest measurement.
            </p>
            <table>
              <thead>
                <tr>
                  <th>Size</th>
                  <th>Bust</th>
                  <th>Waist</th>
                  <th>Hip</th>
                </tr>
              </thead>
              <tbody>
                {sizes.map((s, i) => (
                  <tr key={s}>
                    <td>{s}</td>
                    <td>{80 + 5 * i}</td>
                    <td>{61 + 5 * i}</td>
                    <td>{87 + 5 * i}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <button
              className="dark"
              onClick={() => {
                open(null);
                showSizes(true);
              }}
            >
              Choose size <ArrowRight />
            </button>
          </>
        )}
        {panel === "Shopping bag" &&
          (!count ? (
            <div className="empty">
              <p>Your bag is empty.</p>
              <button className="dark" onClick={() => open("Collection")}>
                Browse collection <ArrowRight />
              </button>
            </div>
          ) : (
            <>
              {bag.map((line, i) => (
                <div className="row" key={line.index + line.size}>
                  <div className="item">
                    <div className="thumbnail">
                      <img
                        src={"/stills/" + looks[line.index].id + ".webp"}
                        alt=""
                      />
                    </div>
                    <div>
                      <span>{looks[line.index].name}</span>
                      <p>Size {line.size}</p>
                      <div className="qty">
                        <button
                          aria-label="Decrease quantity"
                          onClick={() => quantity(i, -1)}
                        >
                          <Minus size={14} />
                        </button>
                        {line.qty}
                        <button
                          aria-label="Increase quantity"
                          onClick={() => quantity(i, 1)}
                        >
                          <Plus size={14} />
                        </button>
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    ${line.qty * looks[line.index].price}
                    <br />
                    <button
                      className="underline"
                      onClick={() => quantity(i, -line.qty)}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
              <div className="total">
                <span>Subtotal</span> ${total} USD
              </div>
              <button className="dark" onClick={() => open("Checkout")}>
                Checkout <ArrowRight />
              </button>
              <button className="underline" onClick={() => open(null)}>
                Continue shopping
              </button>
            </>
          ))}
        {panel === "Checkout" && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setBag([]);
              open("Order complete");
            }}
          >
            <p>
              Demo checkout. Enter sample details. This form takes no payment
              and keeps your data in the browser.
            </p>
            <label>
              Email
              <input type="email" required autoComplete="off" />
            </label>
            <label>
              Full name
              <input required autoComplete="off" />
            </label>
            <label>
              Delivery address
              <input required autoComplete="off" />
            </label>
            <label>
              City
              <input required autoComplete="off" />
            </label>
            <label>
              Postal code
              <input required autoComplete="off" />
            </label>
            <div className="total">
              Total <span>${total} USD</span>
            </div>
            <button className="dark">
              Place demo order <ArrowRight />
            </button>
            <button
              type="button"
              className="underline"
              onClick={() => open("Shopping bag")}
            >
              Return to bag
            </button>
          </form>
        )}
        {panel === "Order complete" && (
          <>
            <p>Demo order complete. Nothing was charged or shipped.</p>
            <button className="dark" onClick={() => open(null)}>
              Return to collection <ArrowRight />
            </button>
          </>
        )}
      </div>
    </dialog>
  );
}
