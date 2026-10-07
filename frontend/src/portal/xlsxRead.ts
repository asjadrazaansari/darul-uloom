/**
 * Minimal .xlsx reader — no library needed. An .xlsx file is a ZIP of XML files;
 * the browser can unzip it itself (DecompressionStream). Returns the first sheet as rows of text.
 */
const td = new TextDecoder("utf-8");

async function inflate(data: Uint8Array): Promise<Uint8Array> {
  const ds = new DecompressionStream("deflate-raw");
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(ds);
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function unzip(buf: ArrayBuffer): Promise<Map<string, () => Promise<string>>> {
  const b = new Uint8Array(buf);
  const v = new DataView(buf);
  let e = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 65557); i--) {
    if (v.getUint32(i, true) === 0x06054b50) { e = i; break; }
  }
  if (e < 0) throw new Error("This is not a valid .xlsx file.");
  const count = v.getUint16(e + 10, true);
  let p = v.getUint32(e + 16, true);
  const files = new Map<string, () => Promise<string>>();
  for (let n = 0; n < count; n++) {
    if (v.getUint32(p, true) !== 0x02014b50) break;
    const method = v.getUint16(p + 10, true);
    const csize = v.getUint32(p + 20, true);
    const nlen = v.getUint16(p + 28, true);
    const xlen = v.getUint16(p + 30, true);
    const clen = v.getUint16(p + 32, true);
    const off = v.getUint32(p + 42, true);
    const name = td.decode(b.subarray(p + 46, p + 46 + nlen));
    files.set(name, async () => {
      const start = off + 30 + v.getUint16(off + 26, true) + v.getUint16(off + 28, true);
      const raw = b.subarray(start, start + csize);
      return td.decode(method === 0 ? raw : await inflate(raw));
    });
    p += 46 + nlen + xlen + clen;
  }
  return files;
}

const unxml = (s: string) =>
  s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");

const texts = (xml: string) => [...xml.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map((m) => unxml(m[1])).join("");
const colIndex = (ref: string) => [...ref.replace(/\d+/g, "")].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;

export async function xlsxToTable(buf: ArrayBuffer): Promise<string[][]> {
  const files = await unzip(buf);
  const read = async (n: string) => (files.has(n) ? await files.get(n)!() : "");

  // first sheet (via workbook relations), fall back to sheet1.xml
  let sheetPath = "xl/worksheets/sheet1.xml";
  const wb = await read("xl/workbook.xml");
  const rid = wb.match(/<sheet\b[^>]*r:id="([^"]+)"/)?.[1];
  if (rid) {
    const rels = await read("xl/_rels/workbook.xml.rels");
    const rel = [...rels.matchAll(/<Relationship\b[^>]*>/g)].map((m) => m[0]).find((t) => t.includes(`Id="${rid}"`));
    const target = rel?.match(/Target="([^"]+)"/)?.[1];
    if (target) sheetPath = target.startsWith("/") ? target.slice(1) : `xl/${target}`;
  }
  const sheet = await read(sheetPath);
  if (!sheet) throw new Error("No sheet found in this .xlsx file.");

  const shared = [...(await read("xl/sharedStrings.xml")).matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)].map((m) => texts(m[1]));

  const table: string[][] = [];
  for (const rm of sheet.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
    const row: string[] = [];
    for (const cm of rm[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = cm[1];
      const ref = attrs.match(/\br="([A-Z]+\d+)"/)?.[1];
      const type = attrs.match(/\bt="([^"]+)"/)?.[1] ?? "";
      const inner = cm[2] ?? "";
      const val = inner.match(/<v>([\s\S]*?)<\/v>/)?.[1] ?? "";
      let out = "";
      if (type === "s") out = shared[Number(val)] ?? "";
      else if (type === "inlineStr") out = texts(inner);
      else if (type === "str" || type === "e") out = unxml(val);
      else if (type === "b") out = val === "1" ? "TRUE" : "FALSE";
      else {
        out = val;
        if (/e/i.test(val) && Number.isFinite(Number(val)) && Number.isInteger(Number(val))) out = BigInt(Number(val)).toString(); // 9.87E9 → 9870000000
      }
      const c = ref ? colIndex(ref) : row.length;
      while (row.length < c) row.push("");
      row[c] = out;
    }
    if (row.some((x) => x.trim() !== "")) table.push(row);
  }
  return table;
}
