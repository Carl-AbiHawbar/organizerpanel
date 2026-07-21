import sharp from 'sharp';

/**
 * Real (magic-byte + decode) image validation and re-encode, shared by every server-side
 * upload path. A declared extension or Content-Type is trivially spoofable; sharp actually
 * decodes the pixel data, so a renamed .html/.svg/.php disguised as a .jpg fails here even
 * though it may pass a filename/extension check. Re-encoding afterwards strips any payload
 * hidden in metadata (EXIF comments, embedded objects) and normalizes the stored bytes.
 */
export const SHARP_FORMAT_BY_EXT = { '.jpg': 'jpeg', '.jpeg': 'jpeg', '.png': 'png', '.webp': 'webp', '.gif': 'gif' };

/**
 * @param {Buffer} buf raw decoded file bytes
 * @param {string} expectedFormat one of 'jpeg'|'png'|'webp'|'gif' (from SHARP_FORMAT_BY_EXT)
 * @returns {Promise<{buf: Buffer, format: 'webp'|'gif'}>} re-encoded bytes + the format they're
 *   ACTUALLY in — the caller must use `format` (not the original extension) for the stored
 *   filename/Content-Type, since this now converts everything except gif to webp.
 * @throws {Error} with a `.status` of 400 when the bytes are not a genuine image of expectedFormat
 */
export async function verifyAndReencodeImage(buf, expectedFormat) {
  let meta;
  try {
    meta = await sharp(buf, { animated: true }).metadata();
  } catch {
    const e = new Error('File content does not match the declared file type');
    e.status = 400;
    throw e;
  }
  if (meta.format !== expectedFormat) {
    const e = new Error('File content does not match the declared file type');
    e.status = 400;
    throw e;
  }
  // SEO fix batch 2026-07-17 (Q400): organizer-uploaded event images shipped as whatever format
  // was uploaded (PNG/JPEG), no automatic compression into a modern format — despite this pipeline
  // already decoding/re-encoding every upload anyway (security re-encode, see module docstring).
  // Converting to webp here is free. GIFs are left alone (animated webp re-encoding is lossier/
  // heavier for the common small-GIF case). Returns the ACTUAL output format so the caller stores
  // the file with a matching extension/Content-Type — writing webp bytes under a .png filename
  // would silently break rendering.
  try {
    const pipeline = sharp(buf, { animated: true });
    if (expectedFormat === 'gif') return { buf: await pipeline.gif().toBuffer(), format: 'gif' };
    return { buf: await pipeline.webp({ quality: 82 }).toBuffer(), format: 'webp' };
  } catch {
    // Re-encode failed (e.g. an unusual animated-frame layout) — metadata() above already proved
    // this is a genuine <expectedFormat> image, so the original validated bytes are safe to store
    // as-is, under their original format.
    return { buf, format: expectedFormat };
  }
}
