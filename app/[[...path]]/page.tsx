import { notFound } from "next/navigation";
import { cache } from "react";
import { headers } from "next/headers";
import { paymentOptions } from "../../lib/payment-options";
import { salesTaxRates } from "../../lib/payments";
import { origin, publicStore } from "../../lib/publication";
import {
  routeMeta,
  breadcrumbSchema,
  jsonForHtml,
  listSchema,
  productSchema,
} from "../../lib/seo";
import { PAGE_SIZE } from "../../lib/collections-content";
import { snapshot } from "../../lib/storage";
import { listPath, titleFor, group, picture, Product } from "../../lib/catalog";
import { guides, policies } from "../../lib/info";
import { StoreProvider, CartPage } from "../bag";
import { Home, Header, Footer } from "../store";
import { Detail, Kit } from "../product";
import { Listing, Compare, Crumbs } from "../collections";
import { Checkout, Orders, Contact } from "../orders";
import { Admin } from "../admin";
import { ArrowRight } from "lucide-react";
export const dynamic = "force-dynamic";
type Props = {
  params: Promise<{ path?: string[] }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};
const routeName = (path: string[] = []) => path.join("/");

const store = cache(snapshot);
function toQuery(params: Awaited<Props["searchParams"]>) {
  return Object.fromEntries(
    Object.entries(params).map(([key, v]) => [
      key,
      Array.isArray(v) ? v[0] || "" : v || "",
    ]),
  );
}
export async function generateMetadata({ params, searchParams }: Props) {
  const k = routeName((await params).path);
  const { products, policies } = await store();
  const p = products.find((v) => "products/" + v.slug === k);
  return routeMeta(
    origin((await headers()).get("host")),
    k,
    products,
    toQuery(await searchParams),
    p,
    policies,
  );
}
function TextPage({ k, text }: { k: string; text: string }) {
  return (
    <article className="narrow stack prose">
      <div className="eyebrow">
        <i />
        Apex Relay / {guides[k] ? "Fit guides" : "Customer care"}
      </div>
      <h1>{titleFor(k)}</h1>
      {text.split("\n\n").map((t, i) => (
        <p key={i}>{t}</p>
      ))}
      <div className="row wrapitems">
        {k === "returns" && (
          <a href="/returns/start" className="primary">
            Start a return <ArrowRight />
          </a>
        )}
        <a
          href={"/support?topic=" + encodeURIComponent(titleFor(k))}
          className="arrow"
        >
          Contact support <ArrowRight size={16} />
        </a>
      </div>
    </article>
  );
}
function Directory({ k, all }: { k: string; all: Product[] }) {
  const guidesPage = k === "fit-guides",
    brands = k === "brands";
  const entries = guidesPage
    ? Object.keys(guides).map(
        (v, i) => ["guides/" + v, titleFor(v), [1, 2, 5, 19, 9][i]] as const,
      )
    : brands
      ? [...new Set(all.map((p) => p.brand))].map(
          (b) =>
            [
              "brands/" + b.toLowerCase(),
              b,
              all.find((v) => v.brand === b)!.photo,
            ] as const,
        )
      : ([
          ["motorcycle/custom", "Custom motorcycle suits", 20],
          ["support?topic=Custom%20auto%20suit", "Custom driver suits", 2],
          ["support?topic=Driver%20cooling", "Driver cooling", 24],
        ] as const);
  return (
    <>
      <h1>{titleFor(k)}</h1>
      <div className="grid">
        {entries.map(([path, t, n]) => (
          <a key={path} href={"/" + path}>
            <div className="photo">
              <img alt={t} title={t} src={picture(n)} loading="lazy" />
            </div>
            <h3>
              {t} <ArrowRight size={16} />
            </h3>
          </a>
        ))}
      </div>
    </>
  );
}
export default async function Page({ params, searchParams }: Props) {
  const k = routeName((await params).path),
    query = toQuery(await searchParams);
  const base = origin((await headers()).get("host"));
  const { products: records, slides, policies: overrides } = await store();
  const products = records.map((item) => {
    const safe = { ...item };
    delete safe.evidence;
    return safe;
  });
  const p = products.find((v) => "products/" + v.slug === k);
  if (
    k.startsWith("products/") &&
    (!p || (query.variant && !p.variants.some((v) => v.id === query.variant)))
  )
    notFound();
  const page = Number(query.page || 1);
  const category = listPath(k) && k !== "search";
  const isFiltered = Object.keys(query).some(
    (key) =>
      !["page", "gclid", "fbclid"].includes(key) && !key.startsWith("utm_"),
  );
  if (
    category &&
    (!Number.isSafeInteger(page) ||
      page < 1 ||
      (!isFiltered &&
        page >
          Math.max(
            1,
            Math.ceil(products.filter((p) => group(p, k)).length / PAGE_SIZE),
          )))
  )
    notFound();
  const schema = p
    ? [productSchema(p, products, base), breadcrumbSchema(base, k, p)]
    : category && !isFiltered
      ? [listSchema(base, k, products, page), breadcrumbSchema(base, k)]
      : !k
        ? [
            {
              "@context": "https://schema.org",
              "@type": "WebSite",
              name: "Apex Relay",
              url: base + "/",
            },
          ]
        : k.startsWith("guides/")
          ? [breadcrumbSchema(base, k)]
          : [];
  function contents() {
    if (p)
      return (
        <Detail
          p={p}
          id={
            query.variant ||
            p.variants.find((v) => v.stock)?.id ||
            p.variants[0].id
          }
        />
      );
    if (k === "communications/kit-builder")
      return products.some((p) => p.cat.startsWith("communications/")) ? (
        <Kit />
      ) : (
        notFound()
      );
    if (k === "cart") return <CartPage />;
    if (k === "checkout")
      return (
        <Checkout
          methods={paymentOptions()}
          publicStore={
            publicStore() || process.env.APEX_LIVE_PAYMENTS === "true"
          }
          taxRates={salesTaxRates()}
        />
      );
    if (k === "compare") return <Compare />;
    if (k === "admin") return <Admin />;
    if (["account", "orders/track", "order-confirmation"].includes(k))
      return (
        <Orders
          params={{
            id: query.id || "",
            token: query.token || "",
            canceled: query.canceled || "",
          }}
          done={k === "order-confirmation"}
        />
      );
    if (
      ["contact", "support", "returns/start", "motorcycle/custom"].includes(k)
    )
      return (
        <Contact
          mode={
            k === "motorcycle/custom"
              ? "Custom"
              : k === "returns/start"
                ? "Return"
                : "Support"
          }
          topic={query.topic}
        />
      );
    if (["fit-guides", "brands", "special-orders"].includes(k))
      return <Directory k={k} all={products} />;
    if (Object.hasOwn(policies, k))
      return <TextPage k={k} text={overrides[k] || policies[k]} />;
    const guide = k.split("/")[1];
    if (k === "guides/" + guide && Object.hasOwn(guides, guide))
      return <TextPage k={guide} text={guides[guide]} />;
    if (listPath(k) && (k === "search" || products.some((p) => group(p, k))))
      return <Listing route={k} initial={query} />;
    notFound();
  }
  const available = slides.filter((slide) =>
    slide.href.includes("kit-builder")
      ? products.some((p) => p.cat.startsWith("communications/"))
      : products.some((p) => group(p, slide.href.slice(1))),
  );
  return (
    <StoreProvider all={products}>
      {schema.map((item, i) => (
        <script
          key={i}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonForHtml(item) }}
        />
      ))}
      <Header route={k} />
      <main id="main">
        {k ? (
          <div className="wrap inside">
            <Crumbs route={k} p={p} />
            {contents()}
          </div>
        ) : available.length ? (
          <Home slides={available} />
        ) : (
          <div className="wrap section">
            <h1>Apex Relay</h1>
            <a href="/shop">Shop equipment</a>
          </div>
        )}
      </main>
      <Footer />
    </StoreProvider>
  );
}
