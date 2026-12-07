/** Rules for photos sent as data URLs (JPEG, PNG or WebP in base64), shared by every module that accepts photos. */

/** Largest accepted photo after decoding (bytes). */
export const PHOTO_MAX_BYTES = 5 * 1024 * 1024;

const IMAGE_DATA_URL_RE = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/;

/** Splits an image data URL into mime type and base64 payload; null when it is not a supported image. */
export function parseImageDataUrl(dataUrl: string): { mimeType: string; base64: string; bytes: number } | null {
  const match = IMAGE_DATA_URL_RE.exec(dataUrl);
  if (!match) return null;
  const base64 = match[2];
  const padding = base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0;
  return { mimeType: match[1], base64, bytes: (base64.length * 3) / 4 - padding };
}
