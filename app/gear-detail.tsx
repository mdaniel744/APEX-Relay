"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import {
  ShoppingCart,
  Check,
  ChevronLeft,
  ChevronRight,
  ImageOff,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  labeledView,
  optionsFor,
  type RequestGear,
  type SourcePhoto,
} from "../lib/sourcing";
import { Modal, useStore } from "./bag";
import { money } from "../lib/catalog";
import { CustomerReviews, Rating } from "./reviews";
import { reviewSummary, type PublicReview } from "../lib/reviews";

function Gallery({
  name,
  album,
  color,
  onError,
}: {
  name: string;
  album: SourcePhoto[];
  color: string;
  onError: (url: string) => void;
}) {
  const [active, select] = useState("");
  const [zoom, setZoom] = useState(false);
  const [magnified, magnify] = useState(false);
  const start = useRef<[number, number] | null>(null);
  const rail = useRef<HTMLDivElement>(null);
  const index = Math.max(
    0,
    album.findIndex((photo) => photo.url === active),
  );
  const photo = album[index];
  const count = album.length;

  useEffect(() => {
    const strip = rail.current;
    const thumb = strip?.children[index];
    if (!strip || !thumb) return;
    const bounds = strip.getBoundingClientRect();
    const item = thumb.getBoundingClientRect();
    if (item.right > bounds.right)
      strip.scrollLeft += item.right - bounds.right;
    if (item.left < bounds.left) strip.scrollLeft -= bounds.left - item.left;
  }, [index, count, zoom]);

  if (!photo) {
    return (
      <div className="gear-empty pdp-photos" role="status">
        <ImageOff size={28} aria-hidden />
        <b>Photos unavailable</b>
        <p>Ask us for a photo of {color || "this model"} with your inquiry.</p>
      </div>
    );
  }

  const caption = labeledView(photo, index);
  const alt = name + " · " + caption;
  const other = color && photo.color !== color;
  const move = (offset: number) => {
    const position = (index + offset + count) % count;
    select(album[position].url);
    magnify(false);
    return position;
  };
  function keys(event: KeyboardEvent) {
    if (
      count < 2 ||
      magnified ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey
    )
      return;
    const offset =
      event.key === "ArrowRight"
        ? 1
        : event.key === "ArrowLeft"
          ? -1
          : event.key === "Home"
            ? -index
            : event.key === "End"
              ? count - 1 - index
              : undefined;
    if (offset === undefined) return;
    event.preventDefault();
    const position = move(offset);
    if (rail.current?.contains(event.target as Node))
      (rail.current.children[position] as HTMLButtonElement)?.focus({
        preventScroll: true,
      });
  }
  const swipe = {
    onTouchStart(e: React.TouchEvent) {
      start.current =
        e.touches.length === 1 && !magnified
          ? [e.touches[0].clientX, e.touches[0].clientY]
          : null;
    },
    onTouchCancel() {
      start.current = null;
    },
    onTouchEnd(e: React.TouchEvent) {
      if (!start.current || count < 2) return;
      const dx = start.current[0] - e.changedTouches[0].clientX;
      const dy = start.current[1] - e.changedTouches[0].clientY;
      start.current = null;
      if (Math.abs(dx) > Math.max(42, Math.abs(dy))) move(Math.sign(dx));
    },
  };

  const controls = count > 1 && (
    <div className="photo-steps">
      <button
        type="button"
        aria-label="Previous image"
        onClick={() => move(-1)}
      >
        <ChevronLeft size={18} />
      </button>
      <span>
        {index + 1} / {count}
      </span>
      <button type="button" aria-label="Next image" onClick={() => move(1)}>
        <ChevronRight size={18} />
      </button>
    </div>
  );
  const info = (
    <div className="gear-caption" aria-live="polite" aria-atomic="true">
      <span>{caption}</span>
      {other && (
        <strong>
          {photo.color ? "Other color shown" : "Color unconfirmed"} · You chose{" "}
          {color}
        </strong>
      )}
    </div>
  );
  return (
    <div
      className="pdp-photos"
      role="region"
      aria-label={name + " photos"}
      onKeyDown={keys}
    >
      <div className="gallery">
        <button
          type="button"
          className="photo"
          {...swipe}
          aria-label={"Zoom " + alt}
          aria-haspopup="dialog"
          onClick={() => setZoom(true)}
        >
          <img
            key={photo.url}
            src={photo.url}
            alt={alt}
            title={alt}
            draggable={false}
            fetchPriority="high"
            referrerPolicy="no-referrer"
            onError={() => onError(photo.url)}
          />
          <ZoomIn size={21} aria-hidden />
        </button>
        {controls}
      </div>
      {info}
      {count > 1 && (
        <div
          className="thumbs"
          ref={rail}
          role="group"
          aria-label="Photo thumbnails"
        >
          {album.map((item, i) => (
            <button
              key={item.url}
              type="button"
              className="photo"
              tabIndex={i === index ? 0 : -1}
              aria-pressed={i === index}
              aria-label={
                labeledView(item, i) + ", photo " + (i + 1) + " of " + count
              }
              onClick={() => select(item.url)}
            >
              <img
                src={item.url}
                loading="lazy"
                referrerPolicy="no-referrer"
                alt={name + " - " + labeledView(item, i)}
                title={name + " · " + labeledView(item, i)}
                onError={() => onError(item.url)}
              />
            </button>
          ))}
        </div>
      )}
      {zoom && (
        <Modal
          title={name}
          close={() => {
            setZoom(false);
            magnify(false);
          }}
        >
          <div className="gear-lightbox">
            <div className="gear-lightbox-tools">
              {controls}
              <button
                className="icon"
                type="button"
                aria-label={magnified ? "Zoom out" : "Zoom in"}
                onClick={() => magnify(!magnified)}
              >
                {magnified ? <ZoomOut /> : <ZoomIn />}
              </button>
            </div>
            <div
              className="gear-enlarged"
              data-zoom={magnified}
              key={photo.url}
              tabIndex={0}
              role="region"
              aria-label="Enlarged product photo"
              {...swipe}
              ref={(node) => {
                if (node && magnified) {
                  node.scrollLeft = (node.scrollWidth - node.clientWidth) / 2;
                  node.scrollTop = (node.scrollHeight - node.clientHeight) / 2;
                }
              }}
            >
              <img
                src={photo.url}
                alt={alt}
                title={alt}
                referrerPolicy="no-referrer"
                onError={() => onError(photo.url)}
              />
            </div>
            {info}
          </div>
        </Modal>
      )}
    </div>
  );
}

export function GearDetail({
  gear,
  reviews = [],
  initialColor = "",
  initialSize = "",
}: {
  gear: RequestGear;
  reviews?: PublicReview[];
  initialColor?: string;
  initialSize?: string;
}) {
  const [selection, setSelection] = useState({
    color: initialColor,
    size: initialSize,
  });
  const [failed, setFailed] = useState<string[]>([]);
  const { addRequest } = useStore();
  const [sizeError, setSizeError] = useState(false);
  const sizesRef = useRef<HTMLDivElement>(null);
  const { colors, color, sizes, matching, photos } = optionsFor(
    gear,
    selection.color,
  );
  const size = sizes.includes(selection.size) ? selection.size : "";
  const selected = matching.find((v) => v.size === size && !!size);
  const name = gear.brand + " " + gear.model;
  const visible = (photo: SourcePhoto) => !failed.includes(photo.url);
  const selectedPhotos = photos.filter(visible);
  // Keep the selected variant even when the only photos show another finish.
  const album =
    selectedPhotos.length >= 2
      ? selectedPhotos
      : [
          ...selectedPhotos,
          ...gear.photos
            .filter((p) => p.color !== color && visible(p))
            .slice(0, 5),
        ];
  function removePhoto(url: string) {
    setFailed((list) => (list.includes(url) ? list : [...list, url]));
  }
  function choose(nextColor: string, nextSize: string) {
    setSizeError(false);
    const options = optionsFor(gear, nextColor);
    const next = {
      color: options.color,
      size: options.sizes.includes(nextSize) ? nextSize : "",
    };
    setSelection(next);
    const url = new URL(location.href);
    for (const [key, value] of Object.entries(next)) {
      if (value) url.searchParams.set(key, value);
      else url.searchParams.delete(key);
    }
    history.replaceState(null, "", url);
  }
  const details = [
    color,
    size ? "Size " + size : "Sizing help",
    selected?.mpn && "MPN " + selected.mpn,
  ]
    .filter(Boolean)
    .join(" · ");
  const topic = [name.slice(0, Math.max(0, 177 - details.length)), details]
    .filter(Boolean)
    .join(" · ")
    .slice(0, 180);
  const rating = reviewSummary(reviews);
  const detailsPanel = (
    <div className="pdp gear-detail">
      <Gallery
        key={gear.slug + ":" + color}
        name={name}
        album={album}
        color={color}
        onError={removePhoto}
      />
      <section className="buy stack" aria-labelledby="gear-title">
        <div>
          <div className="eyebrow">
            <i />
            {gear.brand}
            <span>/</span>
            {gear.type}
          </div>
          <h1 id="gear-title">{name}</h1>
          <a className="review-jump" href="#reviews">
            {rating.count ? (
              <Rating rating={rating} />
            ) : (
              "Be the first to review"
            )}
          </a>
        </div>
        <div className="row spread wrapitems">
          <div className="gear-estimate">
            <strong className="price">{money(gear.priceCents)}</strong>{" "}
            <span>Estimated</span>
          </div>
          <b className="request-badge">By request</b>
        </div>
        <p>{gear.desc}</p>
        {!!colors.length && (
          <div className="pdp-colors">
            <b>Color</b> <span className="gear-choice">{color}</span>
            <div role="group" aria-label="Color">
              {colors.map((option) => {
                const preview = gear.photos.find(
                  (p) => p.color === option && visible(p),
                );
                return (
                  <button
                    type="button"
                    key={option}
                    aria-label={option}
                    aria-pressed={option === color}
                    onClick={() => choose(option, size)}
                  >
                    {preview && (
                      <img
                        src={preview.url}
                        width="40"
                        height="40"
                        alt={name + " - " + option}
                        title={name + " - " + option}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        onError={() => removePhoto(preview.url)}
                      />
                    )}
                    <span>{option}</span>
                    {option === color && <Check size={15} aria-hidden />}
                  </button>
                );
              })}
            </div>
          </div>
        )}
        <div className="pdp-sizes">
          <div className="row spread wrapitems">
            <b>Size</b>
            {size && (
              <button
                type="button"
                className="under"
                onClick={() => choose(color, "")}
              >
                Clear size
              </button>
            )}
          </div>
          {sizes.length ? (
            <div
              className="options"
              role="group"
              aria-label="Size"
              ref={sizesRef}
              aria-describedby="size-guidance"
            >
              {sizes.map((value) => (
                <button
                  type="button"
                  key={value}
                  aria-pressed={value === size}
                  onClick={() => choose(color, value)}
                >
                  {value}
                </button>
              ))}
            </div>
          ) : null}
          <div
            id="size-guidance"
            className={sizeError ? "gear-selection error" : "gear-selection"}
            role="status"
          >
            {sizeError
              ? "Select a size to add this item to your cart."
              : size
                ? ["Size " + size, selected?.mpn && "MPN " + selected.mpn]
                    .filter(Boolean)
                    .join(" · ")
                : sizes.length
                  ? "Choose a size for this color."
                  : "Contact us for sizing options in this color."}
          </div>
        </div>
        <div className="gear-inquiry">
          <button
            type="button"
            className="primary full"
            aria-describedby="request-terms"
            disabled={!sizes.length}
            onClick={() => {
              if (!selected) {
                setSizeError(true);
                sizesRef.current?.querySelector("button")?.focus();
                return;
              }
              addRequest({ slug: gear.slug, color, size });
            }}
          >
            <ShoppingCart size={18} aria-hidden /> Add to cart
          </button>
          <p id="request-terms">
            Request stock, final price and delivery from your cart. This item
            cannot be reserved or paid for online.
          </p>
          <a
            className="under"
            href={"/contact?topic=" + encodeURIComponent(topic)}
          >
            Ask about fit or sizing
          </a>
        </div>
      </section>
    </div>
  );
  return (
    <>
      {detailsPanel}
      <section className="pdp-info" aria-label="Model and fit">
        <div>
          <h2>{name} options</h2>
          <p>
            {gear.type}{" "}
            {gear.cat.endsWith("/jackets")
              ? "motorcycle jacket"
              : "motorcycle helmet"}{" "}
            · {colors.length} colors
          </p>
          <p>{colors.join(" · ")}</p>
        </div>
        <div>
          <h2>Sizes in {color}</h2>
          <p>{sizes.join(" · ")}</p>
          {gear.cat.endsWith("/jackets") ? (
            <p>
              For help with this jacket, include your chest and waist
              measurements and the layers you plan to wear when you contact us.
            </p>
          ) : (
            <a className="under" href="/guides/helmet-fit">
              How to measure for a helmet
            </a>
          )}
        </div>
      </section>
      <CustomerReviews slug={gear.slug} sku="" reviews={reviews} />
    </>
  );
}
