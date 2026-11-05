export type ListingImage = {
  src: string | null;
  kind: "seller" | "catalog" | "missing";
  label: string;
};

export function listingPhotoUrls(value: unknown): string[] {
  let candidate = value;
  if (typeof candidate === "string") {
    try {
      candidate = JSON.parse(candidate);
    } catch {
      return [];
    }
  }
  if (candidate && typeof candidate === "object" && !Array.isArray(candidate)) {
    candidate = (candidate as { items?: unknown }).items;
  }
  if (!Array.isArray(candidate)) return [];
  return candidate
    .filter(
      (url): url is string =>
        typeof url === "string" && /^https?:\/\//.test(url),
    )
    .slice(0, 6);
}

export function selectListingImage(
  photoUrls: unknown,
  catalogImageUrl: unknown,
): ListingImage {
  const sellerPhoto = listingPhotoUrls(photoUrls)[0];
  if (sellerPhoto)
    return { src: sellerPhoto, kind: "seller", label: "Seller photo" };
  if (
    typeof catalogImageUrl === "string" &&
    /^https?:\/\//.test(catalogImageUrl)
  ) {
    return {
      src: catalogImageUrl,
      kind: "catalog",
      label: "Catalog image · representative only",
    };
  }
  return { src: null, kind: "missing", label: "No image available" };
}

export function marketplacePhotoUrlsAreOwned(
  photoUrls: string[],
  publicBaseUrl: string,
): boolean {
  const base = publicBaseUrl.replace(/\/$/, "");
  return (
    photoUrls.length === 0 ||
    Boolean(
      base && photoUrls.every((url) => url.startsWith(`${base}/marketplace/`)),
    )
  );
}
