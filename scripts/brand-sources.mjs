// Review the image sources used by the four reference sites before selecting marks.
const sites = ["https://www.hmsmotorsport.com/pages/brands", "https://bisontrack.com/", "https://www.flyracing.com/helmets/", "https://www.stlouisracegear.com/styler"];
for (const site of sites) {
  try {
    const r = await fetch(site, {signal: AbortSignal.timeout(18000)});
    console.log(site, r.status);
    const page = await r.text();
    const urls = new Set();
    for (const el of page.match(/<img\b[^>]*>/gi) ?? []) {
      const src = el.match(/\bsrc=["']([^"']+)["']/i)?.[1];
      if (!src || src.startsWith("data:")) continue;
      const url = new URL(src.replaceAll("&amp;", "&"), site);
      if (url.protocol !== "https:") continue;
      if (!site.includes("hmsmotor") && !site.includes("stlouis") && !/logo|header__heading/i.test(el)) continue;
      urls.add(url.href.slice(0,340));
    }
    for (const url of [...urls].slice(-95)) console.log("Image", url);
  } catch (e) { console.log("Failed", site, e.message); }
}
