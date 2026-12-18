import assert from "node:assert/strict";
import { test } from "node:test";
import { search, seed } from "../lib/catalog";
import { guides } from "../lib/info";
import { productContent } from "../lib/product-content";

test("catalog copy is complete, distinct, and tied to actual products and guides", () => {
  const catalog = seed();
  const pages = catalog.map(productContent);
  for (const field of [
    "title",
    "metaTitle",
    "metaDescription",
    "imageTitle",
    "imageAlt",
    "description",
  ] as const) {
    assert.equal(
      new Set(pages.map((page) => page[field])).size,
      pages.length,
      field,
    );
  }
  for (const [i, p] of catalog.entries()) {
    const c = pages[i];
    assert.ok(c.title.includes(p.name), p.slug);
    assert.ok(c.metaTitle.includes(p.brand), p.slug);
    assert.ok(c.metaTitle.length >= 50 && c.metaTitle.length <= 60, p.slug);
    assert.ok(
      c.metaDescription.length >= 140 && c.metaDescription.length <= 160,
      p.slug,
    );
    assert.notEqual(c.description, p.desc, p.slug);
    assert.ok(
      c.imageAlt.includes(p.name) && c.imageTitle.includes(p.name),
      p.slug,
    );
    assert.ok(c.highlights.length >= 3 && c.tags.length >= 3, p.slug);
    assert.equal(new Set(c.tags).size, c.tags.length, p.slug);
    assert.ok(
      c.tags.every((tag) => search(p, tag)),
      p.slug,
    );
    assert.ok(
      Object.keys(guides).some((key) => c.guide === "/guides/" + key),
      p.slug,
    );
    assert.ok(c.related.length >= 2, p.slug);
    for (const slug of c.related) {
      assert.notEqual(slug, p.slug);
      assert.ok(
        catalog.some(
          (item) => item.slug === slug && item.status === "Published",
        ),
        slug,
      );
    }
  }
});

test("new products and catalog edits never inherit stale product information", () => {
  const p = seed()[0];
  const edited = {
    ...p,
    desc: "A replacement product description from the catalog editor.",
  };
  assert.equal(productContent(edited).description, edited.desc);
  assert.ok(productContent(edited).metaDescription.includes(edited.desc));
  const fresh = {
    ...edited,
    name: "Test Racing Helmet",
    color: "Blue",
    slug: "new-helmet",
    brand: "Test",
    fit: "",
    desc: "Catalog copy. ".repeat(25),
  };
  const c = productContent(fresh);
  assert.equal(c.title, "Test Racing Helmet in Blue");
  assert.equal(c.description, fresh.desc);
  assert.ok(c.metaDescription.length <= 160);
  assert.ok(c.tags.includes("Blue"));
  assert.deepEqual(c.related, []);
  assert.equal(c.guide, "/guides/helmet-fit");
});

test("admin copy overrides only specified fields and its tags can be searched", () => {
  const p = seed()[0];
  const editorial = {
    title: "New title",
    metaDescription: "Custom snippet",
    imageAlt: "Edited alt",
    tags: ["Track collection"],
  };
  const edited = { ...p, editorial };
  assert.deepEqual(productContent(edited), {
    ...productContent(p),
    ...editorial,
  });
  assert.ok(search(edited, "Track collection"));
  assert.ok(!search(p, "Track collection"));
});
