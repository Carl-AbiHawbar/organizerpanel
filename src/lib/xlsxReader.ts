/**
 * Tiny, dependency-free .xlsx reader for the browser.
 *
 * An .xlsx file is a ZIP of XML parts. We unzip it using the platform's built-in
 * `DecompressionStream("deflate-raw")` (no JSZip, no paid service) and pull the
 * cell text out of the first worksheet — enough to feed the smart guestlist
 * parser. CSV/TXT files are returned as-is.
 *
 * `readGuestFile` is the single entry point used by the UI.
 */

interface ZipEntry {
  name: string;
  method: number;
  data: Uint8Array; // raw (possibly compressed) bytes
}

function u16(view: DataView, off: number) {
  return view.getUint16(off, true);
}
function u32(view: DataView, off: number) {
  return view.getUint32(off, true);
}

/** Locate the End Of Central Directory record (scans backwards over the comment). */
function findEocd(view: DataView, bytes: Uint8Array): number {
  const min = Math.max(0, bytes.length - 22 - 0xffff);
  for (let i = bytes.length - 22; i >= min; i--) {
    if (u32(view, i) === 0x06054b50) return i;
  }
  return -1;
}

/** Parse the central directory into entries (name + method + raw data slice). */
function readZipEntries(bytes: Uint8Array): ZipEntry[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const eocd = findEocd(view, bytes);
  if (eocd < 0) throw new Error("Not a valid .xlsx file");
  const count = u16(view, eocd + 10);
  let ptr = u32(view, eocd + 16); // central directory offset
  const decoder = new TextDecoder();
  const entries: ZipEntry[] = [];

  for (let i = 0; i < count; i++) {
    if (u32(view, ptr) !== 0x02014b50) break; // central dir header signature
    const method = u16(view, ptr + 10);
    const compSize = u32(view, ptr + 20);
    const nameLen = u16(view, ptr + 28);
    const extraLen = u16(view, ptr + 30);
    const commentLen = u16(view, ptr + 32);
    const localOff = u32(view, ptr + 42);
    const name = decoder.decode(bytes.subarray(ptr + 46, ptr + 46 + nameLen));

    // Jump to the local header to find where the actual data begins.
    const localNameLen = u16(view, localOff + 26);
    const localExtraLen = u16(view, localOff + 28);
    const dataStart = localOff + 30 + localNameLen + localExtraLen;
    const data = bytes.subarray(dataStart, dataStart + compSize);
    entries.push({ name, method, data });

    ptr += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

/** Inflate a raw-DEFLATE block using the platform stream API. */
async function inflateRaw(data: Uint8Array): Promise<Uint8Array> {
  const DecompressionStreamCtor = (
    globalThis as unknown as { DecompressionStream?: typeof DecompressionStream }
  ).DecompressionStream;
  if (!DecompressionStreamCtor) {
    throw new Error("This browser can't read .xlsx directly — paste the list or upload a CSV instead.");
  }
  const ds = new DecompressionStreamCtor("deflate-raw");
  const stream = new Blob([data]).stream().pipeThrough(ds);
  const buf = await new Response(stream).arrayBuffer();
  return new Uint8Array(buf);
}

async function entryText(entry: ZipEntry): Promise<string> {
  const raw = entry.method === 0 ? entry.data : await inflateRaw(entry.data);
  return new TextDecoder().decode(raw);
}

function decodeXmlEntities(s: string): string {
  return s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&amp;/g, "&");
}

/** sharedStrings.xml → array of strings (concatenating rich-text runs per <si>). */
function parseSharedStrings(xml: string): string[] {
  const out: string[] = [];
  const siRe = /<si\b[^>]*>([\s\S]*?)<\/si>/g;
  let m: RegExpExecArray | null;
  while ((m = siRe.exec(xml))) {
    const inner = m[1];
    let text = "";
    const tRe = /<t\b[^>]*>([\s\S]*?)<\/t>/g;
    let tm: RegExpExecArray | null;
    while ((tm = tRe.exec(inner))) text += tm[1];
    out.push(decodeXmlEntities(text));
  }
  return out;
}

/** "B12" → column index 1 (0-based). */
function colIndex(ref: string): number {
  const letters = ref.replace(/[0-9]+/g, "");
  let n = 0;
  for (let i = 0; i < letters.length; i++) n = n * 26 + (letters.charCodeAt(i) - 64);
  return n - 1;
}

/** worksheet xml + shared strings → array of row arrays of cell text. */
function parseSheet(xml: string, shared: string[]): string[][] {
  const rows: string[][] = [];
  const rowRe = /<row\b[^>]*>([\s\S]*?)<\/row>/g;
  let rm: RegExpExecArray | null;
  while ((rm = rowRe.exec(xml))) {
    const cells: string[] = [];
    const cellRe = /<c\b([^>]*)(?:\/>|>([\s\S]*?)<\/c>)/g;
    let cm: RegExpExecArray | null;
    while ((cm = cellRe.exec(rm[1]))) {
      const attrs = cm[1] || "";
      const body = cm[2] || "";
      const refMatch = attrs.match(/r="([A-Z]+)\d+"/);
      const typeMatch = attrs.match(/t="([^"]+)"/);
      const type = typeMatch?.[1];
      let value = "";
      if (type === "inlineStr") {
        const t = body.match(/<t\b[^>]*>([\s\S]*?)<\/t>/);
        value = decodeXmlEntities(t?.[1] ?? "");
      } else {
        const v = body.match(/<v\b[^>]*>([\s\S]*?)<\/v>/);
        const raw = v?.[1] ?? "";
        if (type === "s") value = shared[parseInt(raw, 10)] ?? "";
        else value = decodeXmlEntities(raw);
      }
      const idx = refMatch ? colIndex(refMatch[1]) : cells.length;
      cells[idx] = value;
    }
    rows.push(Array.from(cells, (c) => c ?? ""));
  }
  return rows;
}

/** Read the first worksheet of an .xlsx file into a 2-D array of cell text. */
export async function readXlsxRows(file: File): Promise<string[][]> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const entries = readZipEntries(bytes);
  const sharedEntry = entries.find((e) => e.name === "xl/sharedStrings.xml");
  const shared = sharedEntry ? parseSharedStrings(await entryText(sharedEntry)) : [];
  const sheetEntries = entries
    .filter((e) => /^xl\/worksheets\/sheet\d+\.xml$/.test(e.name))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  if (!sheetEntries.length) throw new Error("No sheets found in the workbook");
  return parseSheet(await entryText(sheetEntries[0]), shared);
}

/**
 * Read a guest file of any supported kind into plain text for the parser.
 * - .xlsx → rows flattened to tab-separated lines (parser treats tabs as columns)
 * - .csv / .txt / anything else → raw text
 */
export async function readGuestFile(file: File): Promise<string> {
  const isXlsx =
    /\.xlsx$/i.test(file.name) ||
    file.type === "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  if (isXlsx) {
    const rows = await readXlsxRows(file);
    return rows
      .map((r) => r.map((c) => c.trim()).join("\t"))
      .filter((line) => line.replace(/\t/g, "").trim() !== "")
      .join("\n");
  }
  return file.text();
}
