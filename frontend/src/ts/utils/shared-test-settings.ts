import { compressToURI, decompressFromURI } from "lz-ts";

// Shared links travel in a URL. Local custom tests can still use longer text.
export const maxSharedTextEntries = 8192;
const maxEncodedLength = 8192;
const maxJsonLength = 128 * 1024;

export function encodeSharedTestSettings(json: string): string | null {
  if (json.length > maxJsonLength) return null;
  const encoded = compressToURI(json);
  return encoded.length <= maxEncodedLength ? encoded : null;
}

export function decodeSharedTestSettings(encoded: string): string {
  if (encoded.length > maxEncodedLength) {
    throw new Error("Shared settings link is too long.");
  }

  const json = decompressFromURI(encoded) ?? "";
  if (json.length > maxJsonLength) {
    throw new Error("Shared settings exceed the text size limit.");
  }
  return json;
}
