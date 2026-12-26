import zlib from 'node:zlib';

interface ZipEntry {
  name: string;
  compressionMethod: number;
  compressedSize: number;
  localHeaderOffset: number;
}

export const MAX_ZIP_ENTRIES = 500;
export const MAX_ZIP_ENTRY_BYTES = 10 * 1024 * 1024; // 10 MB per XML entry
export const MAX_ZIP_TOTAL_BYTES = 25 * 1024 * 1024; // 25 MB total extracted per archive

function findEndOfCentralDirectory(buf: Buffer): number {
  const minOffset = Math.max(0, buf.length - 65557);
  for (let i = buf.length - 22; i >= minOffset; i -= 1) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      return i;
    }
  }
  return -1;
}

function listZipEntries(buf: Buffer): ZipEntry[] {
  const eocdOffset = findEndOfCentralDirectory(buf);
  if (eocdOffset === -1) return [];

  const totalEntries = buf.readUInt16LE(eocdOffset + 10);
  if (totalEntries > MAX_ZIP_ENTRIES) {
    return [];
  }
  const centralDirOffset = buf.readUInt32LE(eocdOffset + 16);
  const entries: ZipEntry[] = [];

  let cursor = centralDirOffset;
  for (let i = 0; i < totalEntries && cursor + 46 <= buf.length; i += 1) {
    if (buf.readUInt32LE(cursor) !== 0x02014b50) break;
    const compressionMethod = buf.readUInt16LE(cursor + 10);
    const compressedSize = buf.readUInt32LE(cursor + 20);
    const nameLen = buf.readUInt16LE(cursor + 28);
    const extraLen = buf.readUInt16LE(cursor + 30);
    const commentLen = buf.readUInt16LE(cursor + 32);
    const localHeaderOffset = buf.readUInt32LE(cursor + 42);
    if (cursor + 46 + nameLen > buf.length) break;
    const name = buf.toString('utf-8', cursor + 46, cursor + 46 + nameLen);

    entries.push({ name, compressionMethod, compressedSize, localHeaderOffset });
    cursor += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

function readZipEntryText(
  buf: Buffer,
  entry: ZipEntry,
  budget?: { remainingBytes: number }
): string | null {
  const offset = entry.localHeaderOffset;
  if (offset + 30 > buf.length || buf.readUInt32LE(offset) !== 0x04034b50) {
    return null;
  }
  const nameLen = buf.readUInt16LE(offset + 26);
  const extraLen = buf.readUInt16LE(offset + 28);
  const dataStart = offset + 30 + nameLen + extraLen;
  const dataEnd = dataStart + entry.compressedSize;
  if (dataEnd > buf.length) return null;

  const slice = buf.subarray(dataStart, dataEnd);
  const maxOut = Math.min(MAX_ZIP_ENTRY_BYTES, budget?.remainingBytes ?? MAX_ZIP_ENTRY_BYTES);
  if (maxOut <= 0) return null;

  if (entry.compressionMethod === 0) {
    if (slice.length > maxOut) return null;
    if (budget) budget.remainingBytes -= slice.length;
    return slice.toString('utf-8');
  }
  if (entry.compressionMethod === 8) {
    const inflated = zlib.inflateRawSync(slice, { maxOutputLength: maxOut });
    if (budget) budget.remainingBytes -= inflated.length;
    return inflated.toString('utf-8');
  }
  return null;
}

function decodeXmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_m, code) => String.fromCharCode(Number(code)));
}

function parseSharedStrings(xml: string): string[] {
  const strings: string[] = [];
  const siRegex = /<si\b[^>]*>([\s\S]*?)<\/si>/g;
  let siMatch: RegExpExecArray | null;
  while ((siMatch = siRegex.exec(xml)) !== null) {
    const tParts: string[] = [];
    const tRegex = /<t\b[^>]*>([\s\S]*?)<\/t>/g;
    let tMatch: RegExpExecArray | null;
    while ((tMatch = tRegex.exec(siMatch[1])) !== null) {
      tParts.push(decodeXmlEntities(tMatch[1]));
    }
    strings.push(tParts.join(''));
  }
  return strings;
}

function parseXlsxSheet(xml: string, sharedStrings: string[]): string[] {
  const lines: string[] = [];
  const rowRegex = /<row\b[^>]*>([\s\S]*?)<\/row>/g;
  let rowMatch: RegExpExecArray | null;
  while ((rowMatch = rowRegex.exec(xml)) !== null) {
    const cells: string[] = [];
    const cellRegex = /<c\b([^>]*)>([\s\S]*?)<\/c>/g;
    let cellMatch: RegExpExecArray | null;
    while ((cellMatch = cellRegex.exec(rowMatch[1])) !== null) {
      const attrs = cellMatch[1];
      const inner = cellMatch[2];
      const typeMatch = /\bt="([^"]+)"/.exec(attrs);
      const cellType = typeMatch?.[1];
      const inlineMatch = /<is>[\s\S]*?<t\b[^>]*>([\s\S]*?)<\/t>[\s\S]*?<\/is>/.exec(inner);
      if (inlineMatch) {
        cells.push(decodeXmlEntities(inlineMatch[1]).trim());
        continue;
      }
      const vMatch = /<v>([\s\S]*?)<\/v>/.exec(inner);
      if (!vMatch) continue;
      const rawVal = vMatch[1].trim();
      if (cellType === 's') {
        const idx = Number.parseInt(rawVal, 10);
        const resolved = sharedStrings[idx];
        if (resolved) cells.push(resolved.trim());
      } else {
        cells.push(decodeXmlEntities(rawVal));
      }
    }
    const nonEmpty = cells.filter(Boolean);
    if (nonEmpty.length > 0) {
      lines.push(nonEmpty.join(' | '));
    }
  }
  return lines;
}

function parseDocxDocument(xml: string): string {
  const paragraphs: string[] = [];
  const pRegex = /<w:p\b[^>]*>([\s\S]*?)<\/w:p>/g;
  let pMatch: RegExpExecArray | null;
  while ((pMatch = pRegex.exec(xml)) !== null) {
    const runs: string[] = [];
    const tRegex = /<w:t\b[^>]*>([\s\S]*?)<\/w:t>/g;
    let tMatch: RegExpExecArray | null;
    while ((tMatch = tRegex.exec(pMatch[1])) !== null) {
      runs.push(decodeXmlEntities(tMatch[1]));
    }
    const text = runs.join('').trim();
    if (text) paragraphs.push(text);
  }
  return paragraphs.join('\n');
}

export function extractOfficeDocumentText(buf: Buffer, ext: '.xlsx' | '.docx'): string {
  try {
    const entries = listZipEntries(buf);
    if (entries.length === 0) return '';
    const budget = { remainingBytes: MAX_ZIP_TOTAL_BYTES };

    if (ext === '.xlsx') {
      const sharedEntry = entries.find((e) => e.name === 'xl/sharedStrings.xml');
      const sharedXml = sharedEntry ? readZipEntryText(buf, sharedEntry, budget) : null;
      const sharedStrings = sharedXml ? parseSharedStrings(sharedXml) : [];

      const sheets = entries
        .filter((e) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(e.name))
        .sort((a, b) => a.name.localeCompare(b.name));

      const sections: string[] = [];
      for (const sheet of sheets) {
        const sheetXml = readZipEntryText(buf, sheet, budget);
        if (!sheetXml) continue;
        const rows = parseXlsxSheet(sheetXml, sharedStrings);
        if (rows.length > 0) {
          sections.push(`[${sheet.name}]\n${rows.join('\n')}`);
        }
      }
      return sections.join('\n\n').slice(0, 45000);
    }

    if (ext === '.docx') {
      const docEntry = entries.find((e) => e.name === 'word/document.xml');
      const docXml = docEntry ? readZipEntryText(buf, docEntry, budget) : null;
      return docXml ? parseDocxDocument(docXml).slice(0, 45000) : '';
    }
  } catch {
    return '';
  }
  return '';
}
