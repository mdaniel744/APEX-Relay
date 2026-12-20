"use client";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  ChevronDown,
  LayoutGrid,
  Tags,
  BadgePercent,
  Ruler,
  UserRound,
  Headphones,
  Package,
  ShoppingBag,
} from "lucide-react";
import {
  nav,
  leaves,
  group,
  offerImage,
  offerRange,
  pathFor,
  money,
  activePrice,
  type Product,
} from "../lib/catalog";
import { brands, brandPath } from "../lib/brands";
import { productContent } from "../lib/product-content";
import { Modal } from "./bag";

type LinkPair = [string, string];
const specials: Record<string, LinkPair> = {
  communications: ["communications/kit-builder", "Build a radio kit"],
  motorcycle: ["motorcycle/custom", "Made to measure"],
};
const collectionNames: Record<string, string> = {
  motorcycle: "motorcycle gear",
  karting: "karting gear",
  "vehicle-safety": "vehicle safety equipment",
};

function categoryLinks(k: string, products: Product[]) {
  const links = Object.entries(leaves).filter(
    ([key]) =>
      (key.startsWith(k + "/") ||
        (k === "karting" && key === "helmets/karting") ||
        (k === "helmets" && key === "motorcycle/helmets")) &&
      products.some((p) => p.cat === key),
  );
  if (k === "motorcycle")
    links.unshift(["motorcycle/jackets", "Motorcycle jackets"]);
  if (k === "motorcycle" || k === "helmets")
    links.push(["motorcycle/helmet-styles", "Motorcycle helmets by style"]);
  if (specials[k]) links.push(specials[k]);
  return links;
}

function Department({
  dept,
  products,
  route,
}: {
  dept: string;
  products: Product[];
  route: string;
}) {
  if (dept === "brands")
    return (
      <div className="brandIndex">
        <a href="/brands" className="deptTitle">
          All {brands.length} brands <ArrowRight size={18} />
        </a>
        <div className="deptLinks">
          {brands.map((b) => (
            <a key={b.slug} href={"/brands/" + b.slug}>
              {b.name}
            </a>
          ))}
        </div>
      </div>
    );
  const subset = products.filter((p) => group(p, dept));
  const picked = subset[0];
  const names = new Set(subset.map((p) => brandPath(p.brand)));
  const labels = brands
    .filter((b) => names.has("brands/" + b.slug))
    .slice(0, 6);
  const info = picked && productContent(picked);
  return (
    <>
      <div className="deptSection">
        <a className="deptTitle" href={"/" + dept}>
          All {collectionNames[dept] ?? nav[dept].toLowerCase()}{" "}
          <ArrowRight size={18} />
        </a>
        <div className="deptLinks">
          {categoryLinks(dept, products).map(([key, label]) => (
            <a
              href={"/" + key}
              key={key}
              aria-current={route === key ? "page" : undefined}
            >
              {label}
            </a>
          ))}
        </div>
      </div>
      <div className="deptSection byBrand">
        <a href="/brands" className="deptTitle">
          {labels.length ? "Shop by brand" : "All brands"}{" "}
          <ArrowRight size={18} />
        </a>
        <div className="deptLinks">
          {labels.map((b) => (
            <a key={b.slug} href={"/brands/" + b.slug}>
              {b.name}
            </a>
          ))}
        </div>
      </div>
      {picked && (
        <a className="menuFeature" href={pathFor(picked)}>
          <img
            src={offerImage(picked)}
            alt={info.imageAlt}
            title={info.imageTitle}
          />
          <span>
            <small>{picked.brand}</small>
            <strong>{picked.name}</strong>
            <b>
              {offerRange(picked) && "From "}
              {money(activePrice(picked))}
            </b>
          </span>
        </a>
      )}
    </>
  );
}

function MobileShop({
  departments,
  products,
  close,
  route,
  count,
  sale,
}: {
  departments: LinkPair[];
  products: Product[];
  close: () => void;
  route: string;
  count: number;
  sale: boolean;
}) {
  const [dept, select] = useState("");
  const panel = useRef<HTMLElement>(null);
  const previous = useRef("");
  useEffect(() => {
    const root = panel.current!;
    if (dept) {
      previous.current = dept;
      root.closest("dialog")?.scrollTo(0, 0);
      root
        .querySelector<HTMLButtonElement>(".deptBack")
        ?.focus({ preventScroll: true });
    } else if (previous.current) {
      root
        .querySelector<HTMLButtonElement>(
          '[data-dept="' + previous.current + '"]',
        )
        ?.focus();
    }
  }, [dept]);
  return (
    <Modal title="Shop equipment" close={close} side>
      <nav
        ref={panel}
        className="mobileShop"
        aria-label="Shop navigation"
        onKeyDown={(e) => {
          if (dept && e.key === "ArrowLeft") {
            e.preventDefault();
            select("");
          }
        }}
      >
        {dept ? (
          <div className="mobileSub" key={dept}>
            <button className="deptBack" onClick={() => select("")}>
              <ArrowLeft size={17} /> All departments
            </button>
            <Department dept={dept} products={products} route={route} />
          </div>
        ) : (
          <>
            <div className="menuShortcuts">
              <a href="/shop">
                <LayoutGrid />
                Shop all
              </a>
              <a href="/brands">
                <Tags />
                Brands
              </a>
              {sale && (
                <a href="/sale">
                  <BadgePercent />
                  Sale
                </a>
              )}
            </div>
            <div className="mobileDepartments">
              {departments.map(([key, label]) => {
                const item = products.find((p) => group(p, key));
                return (
                  <button key={key} data-dept={key} onClick={() => select(key)}>
                    <span>{item && <img src={offerImage(item)} alt="" />}</span>
                    {label}
                    <ChevronRight size={18} />
                  </button>
                );
              })}
            </div>
            <div className="menuUtilities">
              <a href="/fit-guides">
                <Ruler />
                Fit guides
              </a>
              <a href="/cart">
                <ShoppingBag />
                Cart ({count})
              </a>
              <a href="/account">
                <UserRound />
                My account
              </a>
              <a href="/orders/track">
                <Package />
                Track order
              </a>
              <a href="/support">
                <Headphones />
                Support
              </a>
            </div>
          </>
        )}
      </nav>
    </Modal>
  );
}

export function Navigation({
  route,
  products,
  mobile,
  toggle,
  count,
  onOpen,
}: {
  route: string;
  products: Product[];
  mobile: boolean;
  toggle: (state: boolean) => void;
  count: number;
  onOpen: () => void;
}) {
  const departments = Object.entries(nav).filter(([key]) =>
    products.some((p) => group(p, key)),
  );
  const sale = products.some((p) => group(p, "sale"));
  const [menu, setMenu] = useState("");
  const bar = useRef<HTMLElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const keyboard = useRef(false);
  const cancel = () => clearTimeout(timer.current);
  const show = (key: string) => {
    cancel();
    if (key) onOpen();
    setMenu(key);
  };
  const delay = (key: string, ms: number) => {
    cancel();
    if (key !== menu) timer.current = setTimeout(() => show(key), ms);
  };
  useEffect(() => {
    const resize = window.matchMedia("(max-width: 980px)");
    const reset = () => {
      cancel();
      setMenu("");
      toggle(false);
    };
    const outside = (e: Event) => {
      if (!bar.current?.contains(e.target as Node)) {
        cancel();
        setMenu("");
      }
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      cancel();
      const trigger = bar.current?.querySelector<HTMLButtonElement>(
        '[aria-expanded="true"]',
      );
      if (trigger && bar.current?.contains(document.activeElement))
        trigger.focus();
      setMenu("");
    };
    resize.addEventListener("change", reset);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    return () => {
      cancel();
      resize.removeEventListener("change", reset);
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [toggle]);
  useEffect(() => {
    if (menu && keyboard.current) {
      bar.current?.querySelector<HTMLAnchorElement>(".drop a")?.focus();
      keyboard.current = false;
    }
  }, [menu]);
  return (
    <>
      <div className="nav">
        <nav
          ref={bar}
          className="wrap"
          aria-label="Main navigation"
          onPointerLeave={(e) => {
            if (e.pointerType === "mouse") delay("", 180);
          }}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) show("");
          }}
        >
          {[...departments, ["brands", "Brands"]].map(([k, label]) => {
            const expanded = menu === k;
            return (
              <div
                key={k}
                className={
                  "navDepartment" +
                  (route.split("/")[0] === k ? " active" : "") +
                  (expanded ? " showing" : "")
                }
                onPointerEnter={(e) => {
                  if (e.pointerType === "mouse") delay(k, menu ? 105 : 60);
                }}
                onFocus={(e) => {
                  if (!expanded && e.target.matches(":focus-visible")) show("");
                }}
                onKeyDown={(e) => {
                  if (
                    e.key === "ArrowDown" &&
                    !e.currentTarget
                      .querySelector(".drop")
                      ?.contains(e.target as Node)
                  ) {
                    e.preventDefault();
                    if (expanded)
                      e.currentTarget
                        .querySelector<HTMLAnchorElement>(".drop a")
                        ?.focus();
                    else {
                      keyboard.current = true;
                      show(k);
                    }
                  }
                }}
              >
                <a
                  href={"/" + k}
                  onClick={(e) => {
                    if (
                      !expanded &&
                      e.detail &&
                      window.matchMedia("(hover: none)").matches
                    ) {
                      e.preventDefault();
                      show(k);
                    }
                  }}
                >
                  {label}
                </a>
                <button
                  aria-label={"Show " + label}
                  aria-expanded={expanded}
                  aria-controls={expanded ? "nav-" + k : undefined}
                  onClick={() => show(expanded ? "" : k)}
                >
                  <ChevronDown size={15} />
                </button>
                {expanded && (
                  <div className="drop" id={"nav-" + k} onPointerEnter={cancel}>
                    <div className="wrap megaContent">
                      <Department dept={k} products={products} route={route} />
                    </div>
                  </div>
                )}
              </div>
            );
          })}
          {sale && (
            <a
              className="accent"
              href="/sale"
              onPointerEnter={() => delay("", 110)}
              onFocus={() => show("")}
            >
              Sale
            </a>
          )}
          <a
            className="fitlink"
            href="/fit-guides"
            onPointerEnter={() => delay("", 110)}
            onFocus={() => show("")}
          >
            <Ruler size={17} /> Fit guides
          </a>
        </nav>
      </div>
      {mobile && (
        <MobileShop
          departments={departments}
          products={products}
          route={route}
          count={count}
          close={() => toggle(false)}
          sale={sale}
        />
      )}
    </>
  );
}
