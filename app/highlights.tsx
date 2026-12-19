"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import type { Slide } from "../lib/catalog";

// Let the browser stop the clocks when a carousel is out of view.
export function useMotionRegion() {
  const region = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState(false);
  const [reduced, setReduced] = useState(true);
  useEffect(() => {
    const el = region.current;
    if (!el) return;
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(preference.matches);
    let onScreen = false;
    const update = () => setVisible(onScreen && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      update();
    });
    sync();
    observer.observe(el);
    document.addEventListener("visibilitychange", update);
    preference.addEventListener("change", sync);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", update);
      preference.removeEventListener("change", sync);
    };
  }, []);
  return { region, visible, reduced };
}

export function Highlights({ slides }: { slides: Slide[] }) {
  const { region, visible, reduced } = useMotionRegion();
  const [index, setIndex] = useState(0);
  const [reading, hold] = useState(false);
  const [touching, touch] = useState(false);
  const origin = useRef<[number, number] | null>(null);
  const active = index % slides.length;
  const slide = slides[active];
  const multiple = slides.length > 1;
  const playing = multiple && visible && !reduced && !reading && !touching;
  const step = (delta: number) =>
    setIndex((n) => (n + delta + slides.length) % slides.length);

  return (
    <section
      ref={region}
      className="hero"
      data-playing={playing}
      aria-label="Equipment highlights"
      aria-roledescription="carousel"
      data-storefront="retail-v1"
      onKeyDown={(e) => {
        if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
          e.preventDefault();
          step(e.key === "ArrowLeft" ? -1 : 1);
        }
      }}
      onTouchStart={(e) => {
        const t = e.touches[0];
        origin.current = e.touches.length === 1 ? [t.clientX, t.clientY] : null;
        touch(true);
      }}
      onTouchCancel={() => {
        origin.current = null;
        touch(false);
      }}
      onTouchEnd={(e) => {
        touch(false);
        const start = origin.current;
        origin.current = null;
        if (!start) return;
        const t = e.changedTouches[0],
          dx = start[0] - t.clientX;
        if (
          Math.abs(dx) > 45 &&
          Math.abs(dx) > Math.abs(t.clientY - start[1]) * 1.25
        )
          step(Math.sign(dx));
      }}
    >
      {slides.map((s, j) => (
        <img
          key={s.image + j}
          className="backdrop"
          data-current={active === j}
          src={s.image}
          alt={s.alt}
          title={s.title}
          aria-hidden={active !== j}
          fetchPriority={j === 0 ? "high" : "low"}
          decoding="async"
        />
      ))}
      <div className="wrap heroInner">
        <div
          className="heroText"
          aria-live={reduced ? "polite" : "off"}
          aria-atomic="true"
          onFocus={() => hold(true)}
          onBlur={() => hold(false)}
        >
          <div key={active} className="heroCopy">
            <div className="eyebrow">
              <i />
              {slide.tag}
            </div>
            <h1>
              {slide.title === "Find a race helmet" ? (
                <>
                  Find a race <br />
                  helmet
                </>
              ) : (
                slide.title
              )}
            </h1>
            <p>{slide.copy}</p>
          </div>
          <a
            className="primary"
            onPointerEnter={(e) => {
              if (e.pointerType === "mouse") hold(true);
            }}
            onPointerLeave={() => hold(false)}
            href={slide.href}
          >
            {slide.cta}
            <ArrowRight size={19} />
          </a>
        </div>
        {multiple && (
          <div className="heroControls row spread">
            <div className="indicators">
              {slides.map((s, j) => (
                <button
                  key={j}
                  aria-label={s.title}
                  aria-pressed={j === active}
                  onClick={() => setIndex(j)}
                >
                  <span className="slideMeter">
                    {j === active && (
                      <i
                        onAnimationEnd={(e) => {
                          if (e.animationName === "slideTime" && !reduced)
                            step(1);
                        }}
                      />
                    )}
                  </span>
                </button>
              ))}
            </div>
            <div className="row">
              <span className="counter">
                {String(active + 1).padStart(2, "0")} <em>/</em>{" "}
                {String(slides.length).padStart(2, "0")}
              </span>
              <button aria-label="Previous slide" onClick={() => step(-1)}>
                <ChevronLeft />
              </button>
              <button aria-label="Next slide" onClick={() => step(1)}>
                <ChevronRight />
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
