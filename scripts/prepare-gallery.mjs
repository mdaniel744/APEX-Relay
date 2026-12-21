// Run before next build. Only the checked-in catalog is a source of requests.
// Any unavailable view is left out of the local mirror, never made a broken file.
import { createHash } from "node:crypto";
import { lookup } from "node:dns";
import { mkdir, readFile, readdir, rename, writeFile } from "node:fs/promises";
import { Agent, get } from "node:https";
import { BlockList } from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = fileURLToPath(new URL("../", import.meta.url));
const gear = path.join(root, "public", "gear");
const lib = path.join(root, "lib");
const hidden = new Set(
  JSON.parse(await readFile(path.join(lib, "hidden-gear.json"), "utf8")),
);
const cache = process.env.CACHE_DIRECTORY
  ? path.join(process.env.CACHE_DIRECTORY, "gallery-images")
  : null;
const sources = [
  "existing-photo-sources",
  "helmet-options-a",
  "helmet-options-b",
  "jacket-extra",
  "jacket-research",
];
const hosts = new Set([
  "4ride.pl",
  "araiamericas.com",
  "cdn-iutgbvdd.sportsbikeshop.co.uk",
  "cdn.shopify.com",
  "cdn11.bigcommerce.com",
  "cdn2.louis.de",
  "cdn3.louis.de",
  "competitionkarting.com",
  "d1o0i0v5q5lp8h.cloudfront.net",
  "d2akct5dekqm4p.cloudfront.net",
  "d5wij71cdd958.cloudfront.net",
  "dainese-cdn.thron.com",
  "data.outletmoto.eu",
  "eu.alpinestars.com",
  "fr.alpinestars.com",
  "hjc-motorsports.com",
  "hjchelmets.us",
  "imageflow.rad.eu",
  "images.tcdn.com.br",
  "img.webike-cdn.net",
  "media.k-parts.nl",
  "medias.la-becanerie.com",
  "motoliberty.com",
  "nipponpower.com",
  "rrmoto.pl",
  "shop.gpmotorcycles.com",
  "shop.schuberth.com",
  "sklep.motormind.pl",
  "static.wixstatic.com",
  "store.drivenasa.com",
  "thekartstore.com",
  "vastqm.com",
  "vault.widen.net",
  "www.24helmets.de",
  "www.agracing.com",
  "www.alpinestars-korea.com",
  "www.alpinestars.com",
  "www.araiamericas.com",
  "www.bobsmotorcycles.com",
  "www.chromeburner.nl",
  "www.cyclegear.com",
  "www.drakekart.com",
  "www.hmsmotorsport.com",
  "www.infinitymotorcycles.com",
  "www.jegs.com",
  "www.ls2usa.com",
  "www.mc-boden.se",
  "www.naps-jp.com",
  "www.revzilla.com",
  "www.shoei-europe.com",
  "www.shoei.es",
  "www.us.bellracing.com",
]);
const maxBytes = 12 * 1024 * 1024;
const deadline = Date.now() + 225_000;
let remainingRequests = 920;
const digest = (data) => createHash("sha256").update(data).digest("hex");
sharp.cache(false);
sharp.concurrency(1);

function checkURL(url) {
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.port ||
    !hosts.has(url.hostname)
  )
    throw Error("Unapproved image origin");
}

// Check the actual DNS results passed to the socket, including after redirects.
const blocked = new BlockList();
for (const [address, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.88.99.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 3],
])
  blocked.addSubnet(address, prefix);
const publicV6 = new BlockList();
publicV6.addSubnet("2000::", 3, "ipv6");
blocked.addSubnet("2001::", 23, "ipv6");
blocked.addSubnet("2001:db8::", 32, "ipv6");
blocked.addSubnet("2002::", 16, "ipv6");
blocked.addSubnet("3fff::", 20, "ipv6");

function publicLookup(hostname, options, done) {
  lookup(hostname, { ...options, all: true }, (error, addresses) => {
    if (error) return done(error);
    const allowed = addresses.filter(({ address, family }) =>
      family === 4
        ? !blocked.check(address)
        : family === 6 &&
          publicV6.check(address, "ipv6") &&
          !blocked.check(address, "ipv6"),
    );
    if (!allowed.length) return done(Error("No public address"));
    if (options.all) return done(null, allowed);
    done(null, allowed[0].address, allowed[0].family);
  });
}
const agent = new Agent({ keepAlive: true, maxSockets: 3, maxFreeSockets: 2 });
async function download(url, signal, redirects = 0) {
  checkURL(url);
  if (remainingRequests-- <= 0 || signal.aborted)
    throw Error("Fetch budget reached");
  const response = await new Promise((resolve, reject) => {
    get(
      url,
      {
        signal,
        agent,
        lookup: publicLookup,
        headers: {
          Accept: "image/webp,image/jpeg,image/png,image/avif",
          "User-Agent": "ApexRelay-ProductGallery/1.0",
        },
      },
      resolve,
    ).on("error", reject);
  });
  const status = response.statusCode;
  const location = response.headers.location;
  if (redirects < 2 && location && [301, 302, 303, 307, 308].includes(status)) {
    response.destroy();
    return download(new URL(location, url), signal, redirects + 1);
  }
  if (status !== 200 || Number(response.headers["content-length"]) > maxBytes) {
    response.destroy();
    throw Error("Image unavailable");
  }
  const chunks = [];
  let bytes = 0;
  for await (const chunk of response) {
    bytes += chunk.length;
    if (bytes > maxBytes) throw Error("Image too large");
    chunks.push(chunk);
  }
  if (!response.complete) throw Error("Incomplete image");
  return Buffer.concat(chunks, bytes);
}

const options = { limitInputPixels: 24_000_000, failOn: "error" };
async function inspect(input) {
  const meta = await sharp(input, options).metadata();
  if (
    !["jpeg", "png", "webp", "heif"].includes(meta.format) ||
    (meta.pages || 1) !== 1 ||
    Math.min(meta.width, meta.height) < 180 ||
    Math.max(meta.width, meta.height) < 380
  )
    throw Error("Unsupported gallery image");
  return meta;
}
async function convert(input) {
  await inspect(input);
  return sharp(input, options)
    .autoOrient()
    .resize(1400, 1400, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 86, effort: 3 })
    .timeout({ seconds: 5 })
    .toBuffer();
}
async function fingerprint(data) {
  const pixels = await sharp(data, options)
    .flatten({ background: "#fff" })
    .resize(128, 128, { fit: "contain", background: "#fff" })
    .removeAlpha()
    .raw()
    .timeout({ seconds: 4 })
    .toBuffer();
  return pixels;
}
// Catch slightly resized or recompressed copies of the original shot.
function matchesExisting(pixels, prior) {
  let difference = 0;
  const threshold = 4 * 4 * pixels.length;
  for (let i = 0; i < pixels.length; i++) {
    const delta = pixels[i] - prior[i];
    difference += delta * delta;
    if (difference > threshold) return false;
  }
  return true;
}
async function atomicWrite(file, data) {
  const tmp = file + "." + process.pid + ".tmp";
  await writeFile(tmp, data);
  await rename(tmp, file);
}

await mkdir(gear, { recursive: true });
if (cache) await mkdir(cache, { recursive: true });
const cached = new Set(cache ? await readdir(cache) : []);
const models = new Map();
const seen = new Set();
const jobs = [];
for (const name of sources) {
  const rows = await readFile(path.join(lib, name + ".json"), "utf8").catch(
    (e) => {
      if (e.code === "ENOENT" && name === "jacket-extra") return "[]";
      throw e;
    },
  );
  for (const { slug, photos = [] } of JSON.parse(rows)) {
    if (hidden.has(slug)) continue;
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 150)
      throw Error("Invalid gallery slug");
    if (!models.has(slug))
      models.set(slug, { total: 0, accepted: 0, images: new Set() });
    const model = models.get(slug);
    const angles = new Map();
    for (const { url, color } of photos) {
      if (typeof url !== "string" || !url || seen.has(url)) continue;
      seen.add(url);
      // Fetch every model's first view, then each additional color before deep galleries.
      const index = angles.get(color) || 0;
      angles.set(color, index + 1);
      const order = model.total++ === 0 ? -1 : index;
      const key = digest("gallery-v1:" + url) + ".webp";
      jobs.push({ slug, model, url, key, order, cached: cached.has(key) });
    }
  }
}
// Compare against the existing primary shot and distribute the first views
// across models before working through the longer galleries.
for (const [slug, model] of models) {
  const original = await readFile(path.join(gear, slug + ".webp")).catch(
    () => null,
  );
  if (original) model.existing = [await fingerprint(original)];
}
jobs.sort((a, b) => Number(b.cached) - Number(a.cached) || a.order - b.order);

const local = new Map();
async function processImage(job) {
  const { slug, model, url, key } = job;
  const source = new URL(url);
  checkURL(source);
  if (
    source.hostname.endsWith(".alpinestars.com") &&
    Number(source.searchParams.get("width")) > 1400
  )
    source.searchParams.set("width", "1400");
  let data;
  if (cache && job.cached) {
    try {
      const prior = await readFile(path.join(cache, key));
      const meta = await inspect(prior);
      if (meta.format === "webp" && Math.max(meta.width, meta.height) <= 1400)
        data = prior;
    } catch {
      // Replace an interrupted cache entry with a verified download.
    }
  }
  if (!data) {
    const time = Math.min(9000, deadline - Date.now());
    if (time <= 0) return;
    data = await convert(await download(source, AbortSignal.timeout(time)));
    if (cache) await atomicWrite(path.join(cache, key), data);
  }
  const pixels = await fingerprint(data);
  if (
    model.images.has(digest(pixels)) ||
    model.existing?.some((prior) => matchesExisting(pixels, prior))
  )
    return;
  model.images.add(digest(pixels));
  model.existing?.push(pixels);
  const file = slug + "-" + digest(data).slice(0, 20) + ".webp";
  await atomicWrite(path.join(gear, file), data);
  local.set(url, "/gear/" + file);
  model.accepted++;
}

let cursor = 0;
async function worker() {
  while (Date.now() < deadline && cursor < jobs.length) {
    const job = jobs[cursor++];
    try {
      await processImage(job);
    } catch {
      // Failed or invalid views do not prevent the store from building.
    }
  }
}
try {
  await Promise.all(Array.from({ length: 7 }, worker));
} finally {
  agent.destroy();
}
const manifest = Object.fromEntries(
  [...local].sort(([a], [b]) => a.localeCompare(b)),
);
await atomicWrite(
  path.join(lib, "gallery-cache.json"),
  JSON.stringify(manifest, null, 2) + "\n",
);
for (const [slug, { total, accepted }] of models)
  console.log(slug + " accepted=" + accepted + " failed=" + (total - accepted));
console.log(
  "Gallery accepted=" + local.size + " failed=" + (jobs.length - local.size),
);
