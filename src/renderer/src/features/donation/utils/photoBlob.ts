import type { DonationPhoto } from '@shared/types/donation';

/**
 * The AI photo comes from the kiosk (Monitor 2) as a `data:` URL. The web app
 * turned it into a Blob with fetch(); in the kiosk app the CSP's connect-src does
 * not allow `data:`, so it is decoded here into the bytes main uploads.
 * Anything that is not a data: URL (a public share URL, blob:) gives null.
 */
export function dataUrlToPhoto(url: string | null | undefined): DonationPhoto | null {
  if (!url || !url.startsWith('data:')) {
    if (url) console.warn('[photoBlob] not a data: URL — photo left out');
    return null;
  }
  const comma = url.indexOf(',');
  if (comma === -1) return null;
  const meta = url.slice(5, comma);
  const payload = url.slice(comma + 1);
  const mime = meta.split(';')[0] || 'application/octet-stream';
  try {
    let bytes: Uint8Array;
    if (/;base64$/i.test(meta)) {
      const binary = atob(payload);
      bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    } else {
      // Percent-encoded: each %XX is one byte (decodeURIComponent would read UTF-8).
      const out: number[] = [];
      for (let i = 0; i < payload.length; i += 1) {
        if (payload[i] === '%' && /^[0-9a-f]{2}$/i.test(payload.slice(i + 1, i + 3))) {
          out.push(parseInt(payload.slice(i + 1, i + 3), 16));
          i += 2;
        } else {
          out.push(payload.charCodeAt(i) & 0xff);
        }
      }
      bytes = new Uint8Array(out);
    }
    if (bytes.byteLength === 0) {
      console.warn('[photoBlob] photo is empty');
      return null;
    }
    return { bytes, mime };
  } catch (err) {
    console.warn('[photoBlob] photo data: URL could not be decoded', err);
    return null;
  }
}
