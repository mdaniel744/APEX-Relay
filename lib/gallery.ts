import cache from "./gallery-cache.json";
import existing from "./existing-photo-sources.json";
import { picture, selectOffer, type Product } from "./catalog";
import type { SourcePhoto } from "./sourcing";

// Only records in the checked-in photo lists can be attached. Raw ECOM URLs
// continue to go through the separate, store-scoped validator.
const files: Record<string, string> = cache;
export const preparedPhotos = Object.keys(files).length;
export const existingGalleries = existing.filter((row) =>
  row.photos.some((photo) => files[photo.url]),
).length;
export const preparedPhoto = (photo: SourcePhoto) => files[photo.url];
const sources = new Map(existing.map((entry) => [entry.slug, entry.photos]));
const colorKey = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");
export function withGallery(model: Product, display = false) {
  const shots = sources.get(model.slug);
  if (!shots?.length) return model;
  function append(
    color: string,
    original: string[] = [],
    views: string[] = [],
  ) {
    const matching = shots!.filter(
      (photo) => colorKey(photo.color) === colorKey(color),
    );
    if (!matching.length) return {};
    const images = original.length ? [...original] : [picture(model.photo)];
    const imageViews = images.map((_, i) => views[i] || "");
    for (const photo of matching) {
      const url = preparedPhoto(photo) || (display ? photo.url : "");
      if (!url || images.includes(url)) continue;
      images.push(url);
      imageViews.push(photo.view || "View " + images.length);
    }
    return { images, imageViews };
  }
  const variants = model.variants.map((v) =>
    v.listing
      ? {
          ...v,
          listing: {
            ...v.listing,
            ...append(v.listing.color, v.listing.images, v.listing.imageViews),
          },
        }
      : v,
  );
  const selected = variants.find((v) => v.id === model.selectedSku);
  return selected?.listing
    ? selectOffer({ ...model, variants }, selected)
    : {
        ...model,
        variants,
        ...append(model.color, model.images, model.imageViews),
      };
}
