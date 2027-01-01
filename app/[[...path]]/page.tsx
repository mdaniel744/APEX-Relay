import { CarePage } from "../care";
import { notFound, permanentRedirect } from "next/navigation";
import { ecomDestination } from "../../lib/ecom-links";
import { cache } from "react";
import { headers } from "next/headers";
import {
  paymentOptions,
  acceptsOrders,
  customerCheckout,
  holdsOnly,
} from "../../lib/payment-options";
import { salesTaxRates } from "../../lib/payments";
import { origin, searchEnabled } from "../../lib/publication";
import { GearCollection, RequestShelf } from "../gear";
import { GearDetail } from "../gear-detail";
import {
  gearByRoute,
  requestModels,
  compactCards,
  gearCards,
  gearIn,
  collectionInfo,
  inquiryMeta,
} from "../../lib/gear-data";
import { requestCategory } from "../../lib/sourcing";
import { withGallery, preparedPhotos } from "../../lib/gallery";
import {
  routeMeta,
  breadcrumbSchema,
  jsonForHtml,
  listSchema,
  productSchema,
  productPageSchema,
} from "../../lib/seo";
import { PAGE_SIZE } from "../../lib/collections-content";
import { snapshot } from "../../lib/storage";
import { listPath, titleFor, group, picture } from "../../lib/catalog";
import { brandFor } from "../../lib/brands";
import { BrandDirectory, BrandGuide } from "../brand-guide";
import { guides, policies } from "../../lib/info";
import { StoreProvider, CartPage } from "../bag";
import { Home, Header, Footer, CatalogNotice } from "../store";
import { Detail, Kit } from "../product";
import { Listing, Compare, Crumbs } from "../collections";
import { Checkout, Orders, Contact } from "../orders";
import { Admin } from "../admin";
import { ArrowRight, ChevronRight } from "lucide-react";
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
  const meta = inquiryMeta(
    origin((await headers()).get("host")),
    k,
    Object.keys(await searchParams).some((key) =>
      ["brand", "q", "type", "color", "size"].includes(key),
    ),
    searchEnabled(),
  );
  if (meta) return meta;
  const { products, policies, catalogSource } = await store();
  if (
    catalogSource === "unavailable" &&
    (k.startsWith("products/") || listPath(k))
  )
    return {
      title: "Equipment temporarily unavailable",
      robots: { index: false, follow: true },
    };
  const p = products.find((v) => "products/" + v.slug === k);
  return routeMeta(
    origin((await headers()).get("host")),
    k,
    products,
    toQuery(await searchParams),
    p,
    policies,
    !customerCheckout() || acceptsOrders(),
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
function Directory({ k }: { k: string }) {
  const guidesPage = k === "fit-guides";
  const entries = guidesPage
    ? Object.keys(guides).map(
        (v, i) => ["guides/" + v, titleFor(v), [1, 2, 5, 19, 9][i]] as const,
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
  const {
    products: records,
    reviews,
    catalogSource,
    revision,
    slides,
    policies: overrides,
    contact,
  } = await store();
  const products = records.map((item) => {
    const safe = { ...item };
    delete safe.evidence;
    return safe;
  });
  const found = products.find((v) => "products/" + v.slug === k);
  const p = found ? withGallery(found) : undefined;
  const special = gearByRoute.get(k);
  const categoryKey = special ? requestCategory(special) : k;
  const section = Object.hasOwn(collectionInfo, categoryKey)
    ? collectionInfo[categoryKey as keyof typeof collectionInfo]
    : undefined;
  if (!p && !section) {
    const destination = ecomDestination(k, products);
    if (destination) permanentRedirect(destination);
  }
  if (
    catalogSource !== "unavailable" &&
    k.startsWith("products/") &&
    (!p || (query.variant && !p.variants.some((v) => v.id === query.variant)))
  )
    notFound();
  const page = Number(query.page || 1);
  const category = !section && listPath(k) && k !== "search";
  const isFiltered = Object.keys(query).some(
    (key) =>
      !["page", "gclid", "fbclid"].includes(key) && !key.startsWith("utm_"),
  );
  if (
    category &&
    catalogSource !== "unavailable" &&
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
  const brand = brandFor(k);
  const schema = section
    ? [
        ...(special
          ? [
              productPageSchema(
                base,
                k,
                special.brand + " " + special.model,
                special.desc,
                special.photos.map((photo) => photo.url),
              ),
            ]
          : []),
        {
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            ["Home", ""],
            [section.name, categoryKey],
            ...(special ? [[special.brand + " " + special.model, k]] : []),
          ].map(([name, path], i) => ({
            "@type": "ListItem",
            position: i + 1,
            name,
            item: base + "/" + path,
          })),
        },
      ]
    : p
      ? [
          productSchema(
            p,
            products,
            base,
            reviews[p.slug],
            !customerCheckout() || acceptsOrders(),
          ),
          breadcrumbSchema(base, k, p),
        ]
      : brand
        ? [
            {
              "@context": "https://schema.org",
              "@type": "Brand",
              name: brand.name,
              description: brand.description,
              url: base + "/" + k,
              ...(brand.logo ? { logo: base + brand.logo } : {}),
            },
            breadcrumbSchema(base, k),
          ]
        : category && !isFiltered
          ? [listSchema(base, k, products, page), breadcrumbSchema(base, k)]
          : !k
            ? [
                {
                  "@context": "https://schema.org",
                  "@type": "WebSite",
                  name: "Apex Relay",
                  url: base + "/",
                  publisher: {
                    "@type": "OnlineStore",
                    name: "Apex Relay",
                    url: base + "/",
                    ...(contact.company ? { legalName: contact.company } : {}),
                    ...(contact.email ? { email: contact.email } : {}),
                    ...(contact.address ? { address: contact.address } : {}),
                    ...(contact.phone ? { telephone: contact.phone } : {}),
                  },
                },
              ]
            : k.startsWith("guides/")
              ? [breadcrumbSchema(base, k)]
              : [];
  function contents() {
    if (special) {
      const related = gearCards
        .filter(
          (item) =>
            item.slug !== special.slug && requestCategory(item) === categoryKey,
        )
        .sort(
          (a, b) =>
            Number(b.type === special.type) - Number(a.type === special.type) ||
            Number(b.brand === special.brand) -
              Number(a.brand === special.brand) ||
            Math.abs(a.priceCents - special.priceCents) -
              Math.abs(b.priceCents - special.priceCents),
        )
        .slice(0, 4);
      return (
        <>
          <GearDetail
            gear={special}
            reviews={reviews[special.slug] ?? []}
            initialColor={query.color}
            initialSize={query.size}
          />
          <RequestShelf
            gear={related}
            relatedTitle={
              categoryKey.endsWith("/jackets")
                ? "More motorcycle jackets"
                : "More motorcycle helmets"
            }
          />
        </>
      );
    }
    if (section)
      return (
        <GearCollection
          items={gearIn(k)}
          title={section.name}
          description={section.description}
          initial={query}
        />
      );
    if (
      !products.length &&
      (k === "shop" ||
        (catalogSource === "unavailable" &&
          (k === "checkout" || listPath(k) || k.startsWith("products/"))))
    )
      return <CatalogNotice unavailable={catalogSource === "unavailable"} />;
    if (p)
      return (
        <Detail
          p={preparedPhotos ? p : withGallery(found!, true)}
          reviews={reviews[p.slug] ?? []}
          id={
            query.variant ||
            p.selectedSku ||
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
          publicStore={customerCheckout()}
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
          details={contact}
          supportPage={k === "support"}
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
    if (k === "brands") return <BrandDirectory />;
    if (brand) {
      const stocked = products.some((item) => group(item, k));
      return (
        <>
          {stocked && <Listing route={k} initial={query} />}
          <BrandGuide brand={brand} stocked={stocked} />
        </>
      );
    }
    if (["fit-guides", "special-orders"].includes(k))
      return <Directory k={k} />;
    if (Object.hasOwn(policies, k))
      return <CarePage k={k} override={overrides[k]} contact={contact} />;
    const guide = k.split("/")[1];
    if (k === "guides/" + guide && Object.hasOwn(guides, guide))
      return <TextPage k={guide} text={guides[guide]} />;
    if (listPath(k) && (k === "search" || products.some((p) => group(p, k))))
      return (
        <Listing
          route={k}
          initial={query}
          gear={
            [
              "search",
              "shop",
              "motorcycle",
              "motorcycle/helmets",
              "helmets",
            ].includes(k)
              ? gearCards
              : []
          }
        />
      );
    notFound();
  }
  const available = slides.filter((slide) =>
    slide.href.includes("kit-builder")
      ? products.some((p) => p.cat.startsWith("communications/"))
      : products.some((p) => group(p, slide.href.slice(1))),
  );
  return (
    <StoreProvider
      all={products}
      revision={revision}
      holdsOnly={holdsOnly()}
      requestModels={requestModels}
    >
      {schema.map((item, i) => (
        <script
          key={i}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonForHtml(item) }}
        />
      ))}
      <Header route={k} gear={compactCards} />
      <main id="main">
        {k ? (
          <div className="wrap inside">
            {section ? (
              <nav aria-label="Breadcrumb" className="gear-trail">
                <a href="/">Home</a>
                <ChevronRight size={14} aria-hidden="true" />
                {special ? (
                  <>
                    <a href={"/" + categoryKey}>{section.name}</a>
                    <ChevronRight size={14} aria-hidden="true" />
                    <span aria-current="page">
                      {special.brand} {special.model}
                    </span>
                  </>
                ) : (
                  <span aria-current="page">{section.name}</span>
                )}
              </nav>
            ) : (
              <Crumbs route={k} p={p} />
            )}
            {contents()}
          </div>
        ) : (
          <Home
            gear={gearCards}
            slides={available}
            unavailable={catalogSource === "unavailable"}
          />
        )}
      </main>
      <Footer details={contact} />
    </StoreProvider>
  );
}
