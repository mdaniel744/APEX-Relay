"use client";
import { deliveryDays } from "../lib/commerce";
import { brandPath } from "../lib/brands";
import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowLeftRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Minus,
  Plus,
  Ruler,
  ShoppingCart,
  Truck,
  ZoomIn,
} from "lucide-react";
import {
  type Product,
  activePrice,
  selectOffer,
  skuPrice,
  offerImage,
  picture,
  pathFor,
  stock,
  isFreightItem,
  money,
  matching,
  group,
  leaves,
} from "../lib/catalog";
import { productContent } from "../lib/product-content";
import { delivery, deliveryArea, supportedZip, states } from "../lib/commerce";
import { canCheckout, lineKey, remaining } from "../lib/cart";
import { Modal, useStore } from "./bag";
import { Card } from "./store";
import { CustomerReviews, Rating } from "./reviews";
import type { PublicReview } from "../lib/reviews";
import { sizeLabel } from "../lib/size-options";
import {
  colorOptions,
  galleryPhotos,
  variantForColor,
  type ColorOption,
} from "../lib/product-options";

function optionLabel(p: Product) {
  if (p.cat === "helmets/parts")
    return !p.sourceModel || /cheek pads/i.test(p.name)
      ? "Pad thickness"
      : "Option";
  if (p.cat === "vehicle-safety/seats")
    return p.sourceModel === "Seat Back Brace" ? "Option" : "Seat width";
  if (
    p.cat === "karting/suits" &&
    (!p.sourceModel || /youth|junior/i.test(p.name))
  )
    return "Junior size";
  if (
    p.cat.startsWith("communications/") ||
    p.cat === "vehicle-safety/harnesses" ||
    p.cat === "helmets/visors"
  )
    return "Option";
  if (
    p.sourceModel &&
    p.variants.some((v) => v.size.length > 14 || /[|·/]/.test(v.size))
  )
    return "Option";
  return "Size";
}

function fittingNote(p: Product) {
  if (/^helmets\/(auto\/|karting)|^motorcycle\/helmets$/.test(p.cat))
    return "Compare your head circumference with the chart for this exact model. A qualified fitter can check the lining and retention system. Confirm the standard required by your event organizer.";
  if (p.cat === "helmets/visors")
    return "Check the shell marking and the latch and pivot details against the manufacturer’s parts list. Ask your organizer about restrictions on visor tint.";
  if (p.cat === "helmets/parts")
    return /cheek pads/i.test(p.name)
      ? "Check the liner code and the thickness marked on the original insert. Ask a helmet fitter about changes to pad thickness."
      : "Verify the part number and shell model with the manufacturer. Ask a qualified fitter to review the installation.";
  if (p.cat.startsWith("communications/"))
    return "Confirm radio models, connectors, cable lengths and wiring with your equipment supplier before selecting a configuration.";
  if (p.cat.startsWith("vehicle-safety/"))
    return "Bring your seating position, mounting details and component references to a qualified motorsport installer. Check event rules for the complete setup.";
  if (p.cat.endsWith("/shoes"))
    return "Measure both feet wearing your driving socks. Check the longer foot against the chart for this model and size system.";
  if (p.cat.endsWith("/gloves"))
    return "Check hand circumference and finger length against the manufacturer’s chart for this glove. Compare the cuff with the sleeves of your suit.";
  if (p.cat.endsWith("/base-layers"))
    return "Measure your chest and sleeve length, then compare the size chart with your usual driving layers.";
  if (p.cat.endsWith("/jackets"))
    return "Compare your chest, waist and sleeve measurements with the manufacturer's chart for this jacket. Check the fit with your usual riding layers.";
  return "Compare your chest, waist, torso and inseam with the manufacturer's chart for this suit. Check sleeve and leg length in your usual riding or driving position.";
}

export function Chart({ p }: { p: Product }) {
  const options = optionLabel(p) === "Option";
  const advice = p.sourceModel
    ? fittingNote(p)
    : p.system === "cm"
      ? "Measure your head just above the eyebrows with the tape level. Compare the result in centimeters with the chart for this helmet."
      : p.system === "US"
        ? "Use the model’s US size chart. Check chest, waist, torso and inseam measurements in your riding layers."
        : p.system === "EU"
          ? "Measure both feet with your driving socks on and compare the longer foot with the model’s EU size chart."
          : p.cat.includes("gloves")
            ? "Measure hand circumference at the knuckles and check finger length against the model’s glove chart."
            : p.cat === "helmets/parts"
              ? "Compare thickness with the marking on your current pads. Check the liner code as well as the thickness."
              : p.cat === "vehicle-safety/seats"
                ? "Compare the seat drawing with your seated hip width, mounting points and cockpit clearance."
                : p.cat === "vehicle-safety/restraints"
                  ? "Have a qualified fitter check the size, anchoring and seat angle for your driving position."
                  : "Measure over your usual layers and compare the measurements with the manufacturer’s size chart for this exact model.";
  return (
    <div className="stack">
      <h3>{p.name}</h3>
      <p>{advice}</p>
      <div
        className="pills"
        aria-label={options ? "Listed options" : "Listed sizes"}
      >
        {p.variants.map((v) => (
          <span key={v.id}>
            {sizeLabel(p, v.size)}
            {!v.stock && " · Sold out"}
          </span>
        ))}
      </div>
      {!options && (
        <p className="note">
          These are the size labels for this model. Ask for the current
          manufacturer’s chart if you’re between sizes.
        </p>
      )}
      <a
        className="arrow"
        href={
          "/support?topic=" +
          encodeURIComponent(p.name + (options ? " options" : " sizing"))
        }
      >
        {options ? "Ask about options" : "Ask about fit"}{" "}
        <ArrowRight size={17} />
      </a>
    </div>
  );
}

function Gallery({ p, components }: { p: Product; components: Product[] }) {
  const [pic, view] = useState(0);
  const [zoom, setZoom] = useState(false);
  const [failed, setFailed] = useState<string[]>([]);
  const strip = useRef<HTMLDivElement>(null);
  const start = useRef<[number, number] | null>(null);
  const text = productContent(p);
  const angle = [1, 2, 7, 19].indexOf(p.photo);
  const full = {
    src: picture(p.photo),
    label: "Full product",
    alt: text.imageAlt,
    title: text.imageTitle,
    crop: 0,
  };
  const direction = (label: string, photo: number) => ({
    src: picture(photo),
    label,
    alt: p.brand + " " + p.name + " in " + p.color + ", " + label.toLowerCase(),
    title: text.imageTitle + " · " + label,
    crop: 0,
  });
  const detail = (crop: number, label: string) => ({
    ...full,
    crop,
    label,
    alt: text.imageAlt + " · " + label,
    title: text.imageTitle + " · " + label,
  });
  const photos = galleryPhotos(p, text.imageAlt, text.imageTitle).filter(
    (item) => !failed.includes(item.src),
  );
  const album = photos.length
    ? photos
    : components.length
      ? components.map((item) => {
          if (item.photo === p.photo) return { ...full, label: item.name };
          const content = productContent(item);
          return {
            src: picture(item.photo),
            label: item.name,
            crop: 0,
            alt: content.imageAlt + " from the " + p.name,
            title: p.name + " · " + content.imageTitle,
          };
        })
      : p.sourceModel || p.images?.length
        ? [full]
        : angle >= 0
          ? [
              full,
              direction("Front view", 37 + angle),
              direction("Rear view", 41 + angle),
              detail(1, "Upper detail"),
            ]
          : [full, detail(1, "Upper detail"), detail(2, "Lower detail")];
  const index = Math.min(pic, album.length - 1);
  const slide = album[index];
  function hideFailed(src: string) {
    if (!p.images?.includes(src)) return;
    setFailed((current) =>
      current.includes(src) ? current : [...current, src],
    );
  }
  // Keep only the thumbnail rail moving, including after zoom and swipes.
  useEffect(() => {
    const rail = strip.current;
    const selected = rail?.children[index];
    if (!rail || !selected) return;
    const box = rail.getBoundingClientRect();
    const item = selected.getBoundingClientRect();
    if (item.left < box.left) rail.scrollLeft += item.left - box.left;
    else if (item.right > box.right) rail.scrollLeft += item.right - box.right;
  }, [index, album.length, zoom]);
  const step = (by: number) => view((index + by + album.length) % album.length);
  function keys(e: React.KeyboardEvent) {
    if (album.length < 2 || e.altKey || e.metaKey || e.ctrlKey || e.shiftKey)
      return;
    const next =
      e.key === "ArrowLeft"
        ? (index + album.length - 1) % album.length
        : e.key === "ArrowRight"
          ? (index + 1) % album.length
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? album.length - 1
              : undefined;
    if (
      next === undefined ||
      (e.target instanceof Element && e.target.closest(".zoomwindow"))
    )
      return;
    e.preventDefault();
    view(next);
    if (e.target instanceof Element && strip.current?.contains(e.target)) {
      (strip.current.children[next] as HTMLButtonElement)?.focus({
        preventScroll: true,
      });
    }
  }
  return (
    <div
      className="pdp-photos"
      role="region"
      aria-label={p.name + " images"}
      onKeyDown={keys}
    >
      <div
        className="gallery"
        onTouchStart={(e) => {
          start.current =
            e.touches.length === 1
              ? [e.touches[0].clientX, e.touches[0].clientY]
              : null;
        }}
        onTouchCancel={() => {
          start.current = null;
        }}
        onTouchEnd={(e) => {
          if (!start.current) return;
          const dx = start.current[0] - e.changedTouches[0].clientX;
          const dy = start.current[1] - e.changedTouches[0].clientY;
          if (Math.abs(dx) > Math.max(45, Math.abs(dy))) step(Math.sign(dx));
          start.current = null;
        }}
      >
        <button
          className="photo"
          aria-label="Zoom product"
          aria-haspopup="dialog"
          onClick={() => setZoom(true)}
        >
          <img
            className={"zoom" + slide.crop}
            src={slide.src}
            onError={() => hideFailed(slide.src)}
            alt={slide.alt}
            title={slide.title}
            fetchPriority="high"
            draggable={false}
          />
          <ZoomIn size={21} />
        </button>
        {components.length > 0 && (
          <span className="tag">{components.length} pieces</span>
        )}
        {album.length > 1 && (
          <div className="photo-steps">
            <button
              type="button"
              onClick={() => step(-1)}
              aria-label="Previous image"
            >
              <ChevronLeft size={18} />
            </button>
            <span aria-live="polite" aria-atomic="true">
              <span className="pdp-sr-only">{slide.label}, photo </span>
              {index + 1} / {album.length}
            </span>
            <button
              type="button"
              onClick={() => step(1)}
              aria-label="Next image"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        )}
      </div>
      {album.length > 1 && (
        <div
          className="thumbs"
          ref={strip}
          role="group"
          aria-label="Product photos"
        >
          {album.map((item, i) => (
            <button
              key={item.src + "-" + item.crop}
              className="photo"
              aria-pressed={index === i}
              tabIndex={index === i ? 0 : -1}
              onClick={() => view(i)}
              aria-label={
                item.label + ", photo " + (i + 1) + " of " + album.length
              }
            >
              <img
                className={"zoom" + item.crop}
                src={item.src}
                onError={() => hideFailed(item.src)}
                alt={item.alt}
                title={item.title}
                loading="lazy"
              />
            </button>
          ))}
        </div>
      )}
      {zoom && (
        <Modal title={p.name} close={() => setZoom(false)}>
          {album.length > 1 && (
            <div className="pdp-zoom-nav row spread">
              <button
                className="icon"
                onClick={() => step(-1)}
                aria-label="Previous photo"
              >
                <ChevronLeft />
              </button>
              <b aria-live="polite">
                {slide.label} · {index + 1} / {album.length}
              </b>
              <button
                className="icon"
                onClick={() => step(1)}
                aria-label="Next photo"
              >
                <ChevronRight />
              </button>
            </div>
          )}
          <div
            className="zoomwindow"
            key={index}
            tabIndex={0}
            aria-label="Enlarged photo"
          >
            <img
              className="zoomed"
              alt={slide.alt}
              title={slide.title}
              src={slide.src}
              onError={() => hideFailed(slide.src)}
              onLoad={(e) => {
                const viewport = e.currentTarget.parentElement!;
                viewport.scrollLeft =
                  (viewport.scrollWidth - viewport.clientWidth) / 2;
                viewport.scrollTop =
                  (viewport.scrollHeight - viewport.clientHeight) *
                  (slide.crop === 1 ? 0 : slide.crop === 2 ? 1 : 0.5);
              }}
            />
          </div>
        </Modal>
      )}
    </div>
  );
}

function VisorCheck({ p }: { p: Product }) {
  const { all } = useStore();
  const [code, model] = useState("");
  const shield = p.cat === "helmets/visors";
  const available = all.filter(
    (x) =>
      !x.sourceModel &&
      !!x.fit &&
      x.cat === (shield ? "helmets/auto/full-face" : "helmets/visors"),
  );
  const item = available.find((x) => x.slug === code);
  if (!available.length) return null;
  return (
    <div className="pdp-interface">
      <label>
        Check {shield ? "your helmet" : "a visor"} · {p.fit} interface
        <select value={code} onChange={(e) => model(e.target.value)}>
          <option value="">Choose a model</option>
          {available.map((x) => (
            <option key={x.slug} value={x.slug}>
              {x.name} · {x.fit}
            </option>
          ))}
          <option value="unknown">My model isn’t listed</option>
        </select>
      </label>
      <div aria-live="polite">
        {code &&
          (item && matching(p.fit, item.fit) === "Documented match" ? (
            <p className="available">
              Matching {p.fit} code.{" "}
              <a className="under" href={pathFor(item)}>
                View {item.name}
              </a>
            </p>
          ) : (
            <p className="error">
              {item ? "Incompatible interface." : "Model not listed."}{" "}
              <a
                className="under"
                href={
                  "/support?topic=" +
                  encodeURIComponent(p.name + " compatibility")
                }
              >
                Ask about compatibility
              </a>
            </p>
          ))}
      </div>
    </div>
  );
}

function DeliveryEstimate({ p, subtotal }: { p: Product; subtotal: number }) {
  const [zip, enter] = useState("");
  const { regions } = useStore();
  const freight = isFreightItem(p);
  const price = delivery(subtotal, freight, false);
  const service = freight ? "Freight" : "Ground";
  const valid = supportedZip(zip, regions);
  return (
    <div className="delivery pdp-delivery">
      <div className="row">
        <Truck size={20} />
        <label htmlFor="delivery-zip">Delivery estimate</label>
        <input
          id="delivery-zip"
          aria-label="Delivery ZIP"
          placeholder="ZIP code"
          inputMode="numeric"
          autoComplete="postal-code"
          value={zip}
          onChange={(e) => enter(e.target.value.replace(/\D/g, "").slice(0, 5))}
          maxLength={5}
        />
      </div>
      <p aria-live="polite">
        {zip && !valid ? (
          <>
            Enter a five-digit ZIP code in {deliveryArea(regions)}.{" "}
            <a className="under" href="/contact?topic=Delivery">
              Ask about delivery
            </a>
          </>
        ) : (
          <>
            {price
              ? service + " shipping · " + money(price)
              : "Free ground shipping"}
            {zip && regions.length === states.length
              ? " to " + zip
              : " to " + deliveryArea(regions)}
            .{" "}
            {"Allow " +
              deliveryDays[service] +
              " business days after payment confirmation. "}
            Final delivery cost depends on your full cart.
          </>
        )}
      </p>
      <div className="row wrapitems pdp-links">
        <a href="/shipping" className="under">
          Delivery details
        </a>
        <a href="/returns" className="under">
          Returns & refunds
        </a>
      </div>
    </div>
  );
}

function ColorPicker({
  current,
  choices,
  currentSize,
  selectColor,
}: {
  current: ColorOption;
  choices: ColorOption[];
  currentSize: string;
  selectColor: (option: ColorOption) => void;
}) {
  const preview = (option: ColorOption) =>
    option.image && (
      <img
        src={option.image}
        aria-hidden="true"
        alt={option.name + " color preview"}
        title={option.name + " color option"}
        width={52}
        height={52}
        onError={(e) => {
          e.currentTarget.hidden = true;
        }}
      />
    );
  if (choices.length === 1)
    return (
      <div className="pdp-one-color">
        {preview(current)}
        <span>
          <b>Color</b> {current.name}
        </span>
      </div>
    );
  return (
    <div className="pdp-colors" role="group" aria-labelledby="color-label">
      <b id="color-label">Color · {current.name}</b>
      <div>
        {choices.map((option) => {
          const fits = option.variants.some(
            (v) => v.size === currentSize && v.stock > 0,
          );
          const hint = !option.available
            ? "Sold out"
            : !fits && currentSize !== "One"
              ? "Other sizes"
              : "";
          return (
            <button
              key={option.name}
              type="button"
              aria-pressed={option === current}
              onClick={() => selectColor(option)}
            >
              {preview(option)}
              <span>
                {option.name}
                {hint && <small>{hint}</small>}
              </span>
              {option === current && <Check size={16} aria-hidden />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function Detail({
  p: model,
  id,
  reviews,
}: {
  p: Product;
  id: string;
  reviews: PublicReview[];
}) {
  const { add, all, pick, compare, cart, ready, open, holdsOnly } = useStore();
  const [sel, choose] = useState(id);
  const [chart, setChart] = useState<Product | null>(null);
  const [requested, count] = useState(1);
  const [parts, change] = useState<string[]>([]);
  const [confirmSize, setConfirmSize] = useState(false);
  const v =
    model.variants.find((o) => o.id === sel) ??
    model.variants.find((o) => o.id === id) ??
    model.variants[0];
  const p = selectOffer(model, v);
  const { current, choices: colors } = colorOptions(model, v);
  const sizes = current.variants;
  const displayColor =
    colors.length > 1 ||
    !!(
      current.name &&
      p.sourceModel &&
      /^(helmets\/(auto\/|karting)|motorcycle\/|driver-gear\/|karting\/)/.test(
        p.cat,
      )
    );
  const needsSize = confirmSize && current.available && v.size !== "One";
  const showSizes = sizes.length > 1 || (colors.length > 1 && v.size !== "One");
  const content = productContent(p);
  const price = activePrice(p);
  const components = (p.components ?? [])
    .map((s) => all.find((x) => x.slug === s))
    .filter((x): x is Product => !!x);
  const choices = components.map((c, i) =>
    c.variants.find((o) => o.id === parts[i]),
  );
  const inStock =
    v.stock > 0 && stock(p, all) > 0 && choices.every((o) => !o || o.stock > 0);
  const fullSet =
    components.length === (p.components?.length ?? 0) && choices.every(Boolean);
  const available = Math.min(
    remaining(cart, v),
    ...choices.map((o) => (o ? remaining(cart, o) : 20)),
  );
  const qty = Math.min(requested, Math.max(1, available));
  const allowed = ready && !needsSize && inStock && fullSet && available >= qty;
  const atLimit = ready && !needsSize && inStock && fullSet && available === 0;
  const selection = { id: v.id, qty, ...(p.components ? { parts } : {}) };
  const inCart =
    atLimit && cart.find((line) => lineKey(line) === lineKey(selection));
  const hasVisor =
    !p.sourceModel &&
    !!p.fit &&
    (p.cat === "helmets/auto/full-face" || p.cat === "helmets/visors");
  const radios = p.cat.startsWith("communications/");
  const fitCode = p.fit && (radios ? "Connection" : "Interface");
  const matches = all.filter(
    (x) =>
      !p.sourceModel &&
      !x.sourceModel &&
      p.fit &&
      x.fit === p.fit &&
      x.cat !== p.cat &&
      x.cat.split("/")[0] === p.cat.split("/")[0],
  );
  const suggestions = p.sourceModel ? all.filter((x) => x.sourceModel) : all;
  const related = Array.from(
    new Set([
      ...content.related,
      ...matches.map((x) => x.slug),
      ...suggestions
        .filter((x) => x.cat === p.cat && x.brand === p.brand)
        .map((x) => x.slug),
      ...suggestions.filter((x) => x.cat === p.cat).map((x) => x.slug),
      ...suggestions
        .filter((x) => x.brand === p.brand && group(x, p.cat.split("/")[0]))
        .map((x) => x.slug),
      ...suggestions
        .filter((x) => group(x, p.cat.split("/")[0]))
        .map((x) => x.slug),
    ]),
  )
    .map((s) => all.find((x) => x.slug === s && x.slug !== p.slug))
    .filter((x): x is Product => !!x)
    .slice(0, 4);
  const sizeName = optionLabel(p);
  const compact =
    p.sourceModel &&
    (sizes.length > 16 || sizes.some((o) => o.size.length > 14));
  const preview = !!p.sourceModel && p.demo && !p.selectedSku;
  const guideName =
    (
      {
        "/guides/seat-fit": "Seat and restraint fit guide",
        "/guides/helmet-fit": "Helmet fit guide",
        "/guides/driver-sizing": "Driver sizing guide",
        "/guides/radio-connections": "Radio connection guide",
        "/guides/motorcycle-fit": "Motorcycle fit guide",
      } as Record<string, string>
    )[content.guide] || "Browse fit guides";

  useEffect(() => {
    const update = () => {
      const active = new URLSearchParams(location.search).get("variant");
      choose(p.variants.find((o) => o.id === active)?.id || id);
      setConfirmSize(false);
      count(1);
    };
    window.addEventListener("popstate", update);
    return () => window.removeEventListener("popstate", update);
  }, [id, p.variants]);

  function select(opt: string, requireSize = false) {
    choose(opt);
    setConfirmSize(requireSize);
    count(1);
    const u = new URL(location.href);
    u.searchParams.set("variant", opt);
    history.replaceState(null, "", u);
  }

  function selectColor(option: ColorOption) {
    if (option === current) return;
    const next = variantForColor(option, v.size);
    // When a color has different sizing, show its photos and price first.
    // Require an explicit size instead of selling the fallback variant.
    select(next.id, needsSize || next.size !== v.size);
  }

  function purchase(now: boolean) {
    if (allowed) add([selection], now);
  }

  return (
    <>
      <div className="detail pdp">
        <Gallery
          key={JSON.stringify([p.slug, p.color, p.images])}
          p={p}
          components={components}
        />
        <section className="buy stack" aria-labelledby="product-name">
          <div>
            <div className="eyebrow">
              <i />
              <a href={"/" + brandPath(p.brand)}>{p.brand}</a>
              <span>/</span>
              <a href={"/" + p.cat}>{leaves[p.cat]}</a>
            </div>
            <h1 id="product-name">{content.title}</h1>
            <a className="review-jump" href="#reviews">
              {p.rating ? (
                <Rating rating={p.rating} />
              ) : (
                "Be the first to review"
              )}
            </a>
            <div className="pdp-identity row wrapitems">
              {p.color && !displayColor && <span>{p.color}</span>}
              {p.sourceModel && !showSizes && v.size !== "One" && (
                <span>
                  {sizeName} {sizeLabel(p, v.size)}
                </span>
              )}
              {!needsSize && <span>SKU {v.id}</span>}
            </div>
          </div>
          <div className="row spread">
            <strong className="price">
              {money(price)}
              {!!p.was && p.was > price && <del>{money(p.was)}</del>}
            </strong>
            <b
              className={
                "pdp-stock " +
                (preview ? "pdp-local" : inStock ? "available" : "error")
              }
              aria-live="polite"
            >
              {preview
                ? "Local preview"
                : inStock
                  ? holdsOnly
                    ? "Available to reserve"
                    : "In stock"
                  : p.date && Date.parse(p.date) > Date.now()
                    ? "Restock expected " + p.date.slice(0, 10)
                    : "Out of stock"}
            </b>
          </div>
          {holdsOnly && (
            <p>
              Online payments are temporarily unavailable. Reserve items for 24
              hours at no charge, or{" "}
              <a href="/contact" className="under">
                contact customer care
              </a>
              .
            </p>
          )}
          {preview && (
            <p className="pdp-preview">
              Prices and stock are for testing. Confirm availability before
              ordering.
            </p>
          )}
          <p>{p.desc}</p>
          {displayColor && (
            <ColorPicker
              current={current}
              choices={colors}
              currentSize={v.size}
              selectColor={selectColor}
            />
          )}
          {showSizes && (
            <div className="pdp-sizes">
              <div className="row spread wrapitems">
                <b id="size-label">
                  {compact || needsSize
                    ? "Choose " +
                      (sizeName === "Option"
                        ? "an option"
                        : "a " + sizeName.toLowerCase())
                    : sizeName + " · " + sizeLabel(p, v.size)}
                </b>
                <button
                  className="arrow"
                  aria-haspopup="dialog"
                  onClick={() => setChart({ ...p, variants: sizes })}
                >
                  <Ruler size={16} />{" "}
                  {sizeName === "Option" ? "Option guide" : "Size guide"}
                </button>
              </div>
              {needsSize && (
                <p role="status">Choose a size for {current.name}.</p>
              )}
              {compact ? (
                <select
                  aria-labelledby="size-label"
                  value={needsSize ? "" : v.id}
                  onChange={(e) => select(e.target.value)}
                >
                  {needsSize && (
                    <option disabled value="">
                      Select size
                    </option>
                  )}
                  {sizes.map((o) => (
                    <option key={o.id} value={o.id} disabled={!o.stock}>
                      {sizeLabel(p, o.size)}
                      {!o.stock && " · Sold out"}
                    </option>
                  ))}
                </select>
              ) : (
                <div
                  className="options"
                  role="group"
                  aria-labelledby="size-label"
                >
                  {sizes.map((o) => (
                    <button
                      key={o.id}
                      aria-pressed={!needsSize && v.id === o.id}
                      disabled={!o.stock}
                      onClick={() => select(o.id)}
                      title={
                        sizeLabel(p, o.size) + (!o.stock ? " · Sold out" : "")
                      }
                    >
                      {o.size.endsWith("-") ? sizeLabel(p, o.size) : o.size}
                      {!o.stock && (
                        <span className="pdp-sr-only"> Sold out</span>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          {components.length > 0 && (
            <div className="pdp-parts">
              {components.map((c, i) => (
                <div key={c.slug}>
                  <div className="row spread">
                    <label htmlFor={"part-" + c.slug}>{c.name}</label>
                    <button
                      aria-haspopup="dialog"
                      className="arrow"
                      onClick={() => setChart(c)}
                    >
                      <Ruler size={15} /> Size guide
                    </button>
                  </div>
                  <select
                    required
                    id={"part-" + c.slug}
                    value={parts[i] || ""}
                    onChange={(e) => {
                      const a = [...parts];
                      a[i] = e.target.value;
                      change(a);
                      count(1);
                    }}
                  >
                    <option value="">Choose size</option>
                    {c.variants.map((x) => (
                      <option
                        value={x.id}
                        key={x.id}
                        disabled={!remaining(cart, x)}
                      >
                        {sizeLabel(c, x.size)}
                        {!x.stock
                          ? " · Sold out"
                          : !remaining(cart, x)
                            ? " · Already in cart"
                            : ""}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          )}
          <div>
            <div className="purchase">
              <div className="qty" role="group" aria-label="Quantity">
                <button
                  aria-label="Decrease"
                  disabled={qty === 1}
                  onClick={() => count(qty - 1)}
                >
                  <Minus />
                </button>
                <output aria-label="Quantity">
                  {inCart ? inCart.qty : qty}
                </output>
                <button
                  aria-label="Increase"
                  disabled={!inStock || !fullSet || qty >= available}
                  onClick={() => count(qty + 1)}
                >
                  <Plus />
                </button>
              </div>
              <button
                className="primary"
                disabled={!allowed && !atLimit}
                onClick={atLimit ? open : () => purchase(false)}
              >
                <ShoppingCart size={18} />
                {needsSize
                  ? "Choose size"
                  : atLimit
                    ? "View cart"
                    : !inStock
                      ? "Out of stock"
                      : !fullSet
                        ? "Choose sizes"
                        : "Add to cart"}
              </button>
              {atLimit ? (
                inCart &&
                canCheckout(cart, all) && (
                  <a className="secondary pdp-buy-now" href="/checkout">
                    {holdsOnly ? "Reserve" : "Checkout"}
                  </a>
                )
              ) : (
                <button
                  className="secondary pdp-buy-now"
                  disabled={!allowed}
                  onClick={() => purchase(true)}
                >
                  {holdsOnly ? "Reserve" : "Buy now"}
                </button>
              )}
            </div>
            <div aria-live="polite" className="pdp-status">
              {atLimit ? (
                <p>
                  {inCart
                    ? `Already in your cart (quantity ${inCart.qty}).`
                    : "Another item in your cart uses the remaining stock for this selection."}
                </p>
              ) : qty > 1 ? (
                <p>
                  {qty} × {money(price)} <b>{money(price * qty)}</b>
                </p>
              ) : null}
            </div>
          </div>
          <div className="pdp-links row wrapitems spread">
            <button
              className="arrow"
              aria-pressed={compare.includes(p.slug)}
              onClick={() => pick(p.slug)}
            >
              <ArrowLeftRight size={17} />
              {compare.includes(p.slug)
                ? "Remove from comparison"
                : "Compare this model"}
            </button>
            {p.cat === "motorcycle/suits" && (
              <a className="arrow" href="/motorcycle/custom">
                Need a custom fit? <ArrowRight size={16} />
              </a>
            )}
            {radios && !p.sourceModel && (
              <a className="arrow" href="/communications/kit-builder">
                Build a radio kit <ArrowRight size={16} />
              </a>
            )}
          </div>
          {hasVisor && <VisorCheck p={p} />}
          <DeliveryEstimate p={p} subtotal={price * qty} />
        </section>
      </div>

      <section className="pdp-info" aria-label="Product information">
        <div>
          <h2>Product details</h2>
          {content.description !== p.desc && <p>{content.description}</p>}
          {!!content.highlights.length && (
            <ul>
              {content.highlights.map((line) => (
                <li key={line}>
                  <Check size={17} aria-hidden="true" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          )}
          {components.length > 0 && (
            <div className="pdp-contents">
              <h3>Included in this set</h3>
              {components.map((c, i) => (
                <a href={pathFor(c, parts[i])} className="arrow" key={c.slug}>
                  {c.name} <ArrowRight size={16} />
                </a>
              ))}
            </div>
          )}
          <div className="pdp-tags pills" aria-label="Product tags">
            {content.tags.map((tag) => (
              <a key={tag} href={"/shop?tag=" + encodeURIComponent(tag)}>
                {tag}
              </a>
            ))}
          </div>
        </div>
        <div className="pdp-more">
          <details open>
            <summary>
              Specifications <ChevronDown size={18} />
            </summary>
            <dl>
              <div>
                <dt>Brand</dt>
                <dd>{p.brand}</dd>
              </div>
              <div>
                <dt>Product</dt>
                <dd>{p.sourceModel || p.name}</dd>
              </div>
              {p.color && (
                <div>
                  <dt>Color</dt>
                  <dd>{p.color}</dd>
                </div>
              )}
              {!needsSize &&
                (showSizes || (p.sourceModel && v.size !== "One")) && (
                  <div>
                    <dt>{sizeName}</dt>
                    <dd>{sizeLabel(p, v.size)}</dd>
                  </div>
                )}
              {!p.sourceModel && p.fit && (
                <div>
                  <dt>{fitCode}</dt>
                  <dd>{p.fit}</dd>
                </div>
              )}
              {!needsSize && (
                <div>
                  <dt>SKU</dt>
                  <dd>{v.id}</dd>
                </div>
              )}
              {!needsSize && v.listing && v.gtin && (
                <div>
                  <dt>GTIN</dt>
                  <dd>{v.gtin}</dd>
                </div>
              )}
              {!needsSize && v.mpn && (
                <div>
                  <dt>Part number</dt>
                  <dd>{v.mpn}</dd>
                </div>
              )}
            </dl>
          </details>
          <details>
            <summary>
              {radios
                ? "Connections & setup"
                : p.sourceModel
                  ? "Fit & selection"
                  : "Fit & care"}{" "}
              <ChevronDown size={18} />
            </summary>
            <p>
              {p.sourceModel
                ? fittingNote(p)
                : radios
                  ? "Confirm plug types, cable lengths and radio compatibility against the manufacturer’s wiring diagrams. Check the operating rules at your circuit."
                  : "Check the manufacturer’s fitting and care instructions for the exact model. Confirm event requirements and any required approvals with your organizer before ordering."}
            </p>
            <a
              href={"/support?topic=" + encodeURIComponent(p.name)}
              className="under"
            >
              Ask about this product
            </a>
          </details>
          <a className="arrow" href={content.guide}>
            {guideName} <ArrowRight size={17} />
          </a>
        </div>
      </section>
      <CustomerReviews slug={p.slug} sku={v.id} reviews={reviews} />
      {chart && (
        <Modal
          title={
            optionLabel(chart) === "Option" ? "Option guide" : "Size guide"
          }
          close={() => setChart(null)}
        >
          <Chart p={chart} />
        </Modal>
      )}
      {!!related.length && (
        <section className="pdp-related">
          <div className="row spread blockTitle">
            <h2>Related equipment</h2>
            <a href={"/" + p.cat} className="arrow">
              Shop {leaves[p.cat].toLowerCase()} <ArrowRight size={17} />
            </a>
          </div>
          <div className="grid">
            {related.map((x) => (
              <Card p={x} key={x.slug} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}

export function Kit() {
  const { all, add, cart, ready, holdsOnly } = useStore();
  const group = (key: string) =>
    all.filter(
      (item) => !item.sourceModel && item.cat === "communications/" + key,
    );
  const radios = group("radios"),
    headsets = group("crew"),
    cables = group("car").filter(
      (x) => x.slug === "straight" || x.slug === "coil",
    );
  const initial = (items: Product[]) =>
    items.find((p) => stock(p, all) > 0)?.slug ?? items[0]?.slug ?? "";
  const [radio, r] = useState(() => initial(radios));
  const [head, h] = useState(() => initial(headsets));
  const [cable, c] = useState(() => initial(cables));
  const [n, count] = useState(1);
  const find = (slug: string) => all.find((p) => p.slug === slug);
  const base = find(radio),
    crew = find(head),
    wire = find(cable),
    ptt = find("push");
  const compatible = (p: Product) =>
    matching(base?.fit || "", p.fit) === "Documented match";
  const variant = (p: Product) =>
    p.variants.find((v) => v.id === p.selectedSku) ?? p.variants[0];
  const headsetMatch = headsets.find(
    (p) => compatible(p) && remaining(cart, variant(p)) >= n,
  );
  const audio = group("helmet-kits").filter(compatible);
  const mic = audio.find((p) => remaining(cart, variant(p))) ?? audio[0];
  if (!base || !crew || !wire || !ptt) {
    return (
      <section className="narrow stack">
        <h1>Build a radio kit</h1>
        <p>A required component is currently unavailable.</p>
        <a href="/support?topic=Radio%20kit" className="arrow">
          Ask about a radio kit <ArrowRight size={17} />
        </a>
      </section>
    );
  }
  const parts = [base, crew, wire, ...(mic ? [mic] : []), ptt];
  const lines = parts.map((p, i) => ({
    id: variant(p).id,
    qty: i === 1 ? n : 1,
  }));
  const total = parts.reduce(
    (sum, p, i) => sum + skuPrice(p, lines[i].id) * lines[i].qty,
    0,
  );
  const shortage = parts.find(
    (p, i) => remaining(cart, variant(p)) < lines[i].qty,
  );
  const fits = !!mic && parts.every(compatible);
  const canAdd = ready && fits && !shortage;
  const choices = (items: Product[]) =>
    items.map((p) => (
      <option key={p.slug} value={p.slug} disabled={!stock(p, all)}>
        {p.name} · {p.fit}
        {stock(p, all) ? "" : " · Sold out"}
      </option>
    ));
  return (
    <section className="pdp-kit">
      <h1>Build a radio kit</h1>
      <div className="split">
        <div className="stack">
          <p>
            Select a pair of radios and a crew headset with the same connection
            code. Each item goes into your cart separately.
          </p>
          <label>
            1. Radio system
            <select value={radio} onChange={(e) => r(e.target.value)}>
              {choices(radios)}
            </select>
          </label>
          <label>
            2. Crew headset
            <select value={head} onChange={(e) => h(e.target.value)}>
              {choices(headsets)}
            </select>
          </label>
          {!compatible(crew) && headsetMatch && (
            <button className="arrow" onClick={() => h(headsetMatch.slug)}>
              Use {headsetMatch.name} instead <ArrowRight size={16} />
            </button>
          )}
          <label>
            Headset quantity
            <select value={n} onChange={(e) => count(+e.target.value)}>
              {[1, 2, 3, 4].map((x) => (
                <option key={x} disabled={x > remaining(cart, variant(crew))}>
                  {x}
                </option>
              ))}
            </select>
          </label>
          <label>
            3. Car cable
            <select value={cable} onChange={(e) => c(e.target.value)}>
              {cables.map((p) => (
                <option key={p.slug} value={p.slug} disabled={!stock(p, all)}>
                  {p.name} · {money(activePrice(p))}
                  {!stock(p, all) && " · Sold out"}
                </option>
              ))}
            </select>
          </label>
          <p className="note">
            One steering button and a helmet audio set are included in the kit
            total. Additional headsets don’t include additional radios.
          </p>
          <a className="arrow" href="/guides/radio-connections">
            Radio connection guide <ArrowRight size={17} />
          </a>
        </div>
        <div className="box stack">
          <h2>Kit contents</h2>
          <div>
            {parts.map((p, i) => {
              const info = productContent(p);
              return (
                <a className="line" key={p.slug} href={pathFor(p)}>
                  <img
                    src={offerImage(p)}
                    alt={info.imageAlt}
                    title={info.imageTitle}
                  />
                  <span>
                    {lines[i].qty} × {p.name}
                  </span>
                  <b>{money(skuPrice(p, lines[i].id) * lines[i].qty)}</b>
                </a>
              );
            })}
          </div>
          <div className="stack" aria-live="polite">
            <h3 className="row spread">
              Kit total <span>{money(total)}</span>
            </h3>
            {!compatible(crew) ? (
              <p className="error">
                Incompatible connection. Choose a headset with code {base.fit}.
              </p>
            ) : !fits ? (
              <p className="error">
                A matching helmet audio set or cable is unavailable. Try another
                radio.
              </p>
            ) : shortage ? (
              <p className="error">
                {shortage.name} is unavailable in this quantity. Check your
                selection and{" "}
                <a className="under" href="/cart">
                  your cart
                </a>
                .
              </p>
            ) : (
              <span className="row available">
                <Check size={17} /> Matching connection codes
              </span>
            )}
          </div>
          <button
            className="primary"
            disabled={!canAdd}
            onClick={() => add(lines)}
          >
            <ShoppingCart size={18} /> Add kit to cart
          </button>
          <button
            className="secondary"
            disabled={!canAdd}
            onClick={() => add(lines, true)}
          >
            {holdsOnly ? "Reserve" : "Buy now"} <ArrowRight size={17} />
          </button>
        </div>
      </div>
    </section>
  );
}
