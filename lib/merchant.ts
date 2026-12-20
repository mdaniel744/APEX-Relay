import { selectOffer } from "./catalog";
import {
  type Product,
  activePrice,
  pathFor,
  leaves,
  nav,
  stock,
} from "./catalog";
import { configuredOrigin, merchantIssues, isVerified } from "./publication";
import { productImages, sizeText, summary } from "./seo";
import { productContent } from "./product-content";
export const problems = merchantIssues;
export const xml = (s: string) =>
  s
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
const tag = (k: string, v: string) =>
  "<g:" + k + ">" + xml(v) + "</g:" + k + ">";
const structured = (key: string, text: string) =>
  "<g:structured_" +
  key +
  ">" +
  tag("digital_source_type", "trained_algorithmic_media") +
  tag("content", text) +
  "</g:structured_" +
  key +
  ">";
const usd = (n: number) => (n / 100).toFixed(2) + " USD";

export function feed(items: Product[], preview = false) {
  const host = preview ? "https://preview.invalid" : configuredOrigin();
  const seen = new Set<string>();
  const rows = items
    .filter((p) =>
      preview
        ? p.status === "Published"
        : isVerified(p) && merchantIssues(p).length === 0,
    )
    .flatMap((model) => {
      return model.variants.map((v) => {
        const p = selectOffer(model, v);
        const content = productContent(p);
        const productTitle = content.title.includes(p.name)
          ? content.title
          : p.brand + " " + p.name;
        if (seen.has(v.id)) throw Error("Duplicate offer " + v.id);
        seen.add(v.id);
        const price = activePrice(p),
          sale = p.was && price < p.was;
        const available = v.stock > 0 && (!p.components || stock(p, items) > 0);
        const group = p.variants.length > 1;
        const axis = (key: string, value: string) =>
          "<g:variant_option>" +
          tag("name", key) +
          tag("value", value) +
          "</g:variant_option>";
        const label = [productTitle, sizeText(p, v.size)]
          .filter(Boolean)
          .join(", ");
        return (
          "<item>" +
          tag("id", v.id) +
          structured("title", label.slice(0, 150)) +
          structured("description", summary(p).slice(0, 5000)) +
          tag("brand", p.brand) +
          tag("link", host + pathFor(p, v.id)) +
          tag("canonical_link", host + pathFor(p)) +
          tag("condition", "new") +
          tag("image_link", new URL(productImages(p, items)[0], host).href) +
          productImages(p, items)
            .slice(1, 11)
            .map((src) => tag("additional_image_link", new URL(src, host).href))
            .join("") +
          tag(
            "product_type",
            nav[p.cat.split("/")[0]] + " > " + leaves[p.cat],
          ) +
          tag("color", p.color) +
          tag("availability", available ? "in_stock" : "out_of_stock") +
          tag("price", usd(sale ? p.was! : price)) +
          (sale ? tag("sale_price", usd(price)) : "") +
          (p.components ? tag("is_bundle", "yes") : "") +
          (!p.demo && v.gtin ? tag("gtin", v.gtin) : "") +
          (!p.demo && v.mpn ? tag("mpn", v.mpn) : "") +
          (!p.demo && p.evidence?.noIdentifiers
            ? tag("identifier_exists", "no")
            : "") +
          (p.gender ? tag("gender", p.gender) : "") +
          (p.ageGroup ? tag("age_group", p.ageGroup) : "") +
          (group
            ? tag("item_group_id", p.slug) +
              tag("item_group_title", p.name) +
              axis("size", v.size) +
              axis("color", p.color)
            : "") +
          (v.size !== "One"
            ? tag("size", p.system === "cm" ? v.size + " cm" : v.size)
            : "") +
          (["US", "EU"].includes(p.system)
            ? tag("size_system", p.system)
            : "") +
          "</item>"
        );
      });
    });
  return (
    '<?xml version="1.0" encoding="UTF-8"?><rss xmlns:g="http://base.google.com/ns/1.0" version="2.0"><channel><title>' +
    (preview
      ? "Apex Relay internal review"
      : "Apex Relay Motorsport Equipment") +
    "</title><link>" +
    xml(host) +
    "</link><description>" +
    (preview
      ? "Private catalog review only"
      : "Racing helmets, driver gear and motorsport equipment") +
    "</description>" +
    rows.join("") +
    "</channel></rss>"
  );
}
