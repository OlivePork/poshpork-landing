import { createHash } from "crypto";

/**
 * Bunny Stream.
 *
 * The film lives in one Bunny library. Its play links are signed here, on
 * the server, with BUNNY_TOKEN_KEY (a Vercel environment variable), so the
 * key never reaches a browser. A signed link stops working after a few
 * hours, which means a copied link is no use to anybody who hasn't paid.
 */
export const BUNNY_LIBRARY_ID = "849219";

/** How long a play link stays valid. Long enough for a slow evening. */
const LINK_HOURS = 6;

export function bunnyEmbedUrl(videoId: string): string {
  const params = new URLSearchParams({
    autoplay: "false",
    preload: "true",
    responsive: "true",
  });

  const key = process.env.BUNNY_TOKEN_KEY;
  if (key) {
    const expires = Math.floor(Date.now() / 1000) + LINK_HOURS * 3600;
    const token = createHash("sha256").update(key + videoId + expires).digest("hex");
    params.set("token", token);
    params.set("expires", String(expires));
  } else {
    console.warn("BUNNY_TOKEN_KEY is not set: the film link is unsigned.");
  }

  return `https://iframe.mediadelivery.net/embed/${BUNNY_LIBRARY_ID}/${videoId}?${params}`;
}
