import JSZip from 'jszip';
import { XMLParser } from 'fast-xml-parser';

export const MAX_ARCHIVE_TEXT_CHARS = 12 * 1024 * 1024;
const MAX_ARCHIVE_ENTRY_CHARS = 5 * 1024 * 1024;
const MAX_EPUB_CHAPTERS = 500;

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  removeNSPrefix: false,
  parseTagValue: false,
  parseAttributeValue: false,
  trimValues: false,
});

type XmlRecord = Record<string, unknown>;

function isRecord(value: unknown): value is XmlRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function localName(key: string): string {
  const parts = key.split(':');
  return parts[parts.length - 1] ?? key;
}

function collectByLocalName(node: unknown, wanted: string, output: unknown[] = []): unknown[] {
  if (Array.isArray(node)) {
    for (const item of node) collectByLocalName(item, wanted, output);
    return output;
  }

  if (!isRecord(node)) return output;

  for (const [key, value] of Object.entries(node)) {
    if (localName(key) === wanted) {
      if (Array.isArray(value)) output.push(...value);
      else output.push(value);
    }
    collectByLocalName(value, wanted, output);
  }

  return output;
}

function attributesOf(node: unknown): Record<string, string> {
  if (!isRecord(node)) return {};
  const attributes: Record<string, string> = {};
  for (const [key, value] of Object.entries(node)) {
    if (key.startsWith('@_')) {
      attributes[key.slice(2)] = String(value ?? '');
    }
  }
  return attributes;
}

function decodeHtmlEntities(text: string): string {
  const named: Record<string, string> = {
    amp: '&',
    lt: '<',
    gt: '>',
    quot: '"',
    apos: "'",
    nbsp: ' ',
  };

  return text.replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z]+);/g, (match, entity: string) => {
    if (entity.startsWith('#x')) {
      const code = Number.parseInt(entity.slice(2), 16);
      return Number.isFinite(code) ? String.fromCharCode(code) : match;
    }
    if (entity.startsWith('#')) {
      const code = Number.parseInt(entity.slice(1), 10);
      return Number.isFinite(code) ? String.fromCharCode(code) : match;
    }
    return named[entity.toLowerCase()] ?? match;
  });
}

function htmlToText(html: string): string {
  return decodeHtmlEntities(htmlToPlainText(html))
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function htmlToPlainText(html: string): string {
  return html
    .replace(/<!--[^]*?-->/g, '')
    .replace(/<script\b[^]*?<\/script\s*>/gi, '')
    .replace(/<style\b[^]*?<\/style\s*>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|section|article|header|footer|li|tr|h[1-6]|blockquote|pre)\s*>/gi, '\n\n')
    .replace(/<li\b[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, '');
}

function directoryName(path: string): string {
  const index = path.lastIndexOf('/');
  return index >= 0 ? path.slice(0, index) : '';
}

function resolveArchivePath(baseDirectory: string, href: string): string {
  const withoutFragment = href.split('#')[0] ?? href;
  let decoded = withoutFragment;
  try {
    decoded = decodeURIComponent(withoutFragment);
  } catch {
    decoded = withoutFragment;
  }

  const combined = decoded.startsWith('/')
    ? decoded.slice(1)
    : [baseDirectory, decoded].filter(Boolean).join('/');
  const parts: string[] = [];

  for (const part of combined.split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') parts.pop();
    else parts.push(part);
  }

  return parts.join('/');
}

async function readZipEntry(
  zip: JSZip,
  path: string,
  archiveLabel: string,
): Promise<string> {
  const file = zip.file(path);
  if (!file) {
    throw new Error(`The ${archiveLabel} archive is missing required content.`);
  }

  const text = await file.async('string');
  if (text.length > MAX_ARCHIVE_ENTRY_CHARS) {
    throw new Error(`The ${archiveLabel} contains an oversized content document.`);
  }
  return text;
}

async function loadZip(buffer: ArrayBuffer, archiveLabel: string): Promise<JSZip> {
  try {
    return await JSZip.loadAsync(buffer);
  } catch {
    throw new Error(`The ${archiveLabel} archive could not be read. It may be damaged or protected.`);
  }
}

export async function extractEpubText(buffer: ArrayBuffer): Promise<string> {
  const zip = await loadZip(buffer, 'EPUB');
  const containerXml = await readZipEntry(zip, 'META-INF/container.xml', 'EPUB');
  const container = xmlParser.parse(containerXml) as unknown;
  const rootfiles = collectByLocalName(container, 'rootfile');
  const rootfilePath = attributesOf(rootfiles[0])['full-path'];

  if (!rootfilePath) {
    throw new Error('The EPUB package document could not be found.');
  }

  const opfPath = resolveArchivePath('', rootfilePath);
  const opfXml = await readZipEntry(zip, opfPath, 'EPUB');
  const packageDocument = xmlParser.parse(opfXml) as unknown;
  const opfDirectory = directoryName(opfPath);

  const manifest = new Map<string, string>();
  for (const item of collectByLocalName(packageDocument, 'item')) {
    const attributes = attributesOf(item);
    if (attributes.id && attributes.href) {
      manifest.set(attributes.id, resolveArchivePath(opfDirectory, attributes.href));
    }
  }

  const spinePaths = collectByLocalName(packageDocument, 'itemref')
    .map((item) => attributesOf(item).idref)
    .map((id) => manifest.get(id))
    .filter((path): path is string => Boolean(path));

  const chapterPaths = (spinePaths.length > 0
    ? spinePaths
    : Object.values(zip.files)
        .map((file) => file.name)
        .filter((name) => /\.(xhtml?|html?)$/i.test(name))
        .sort())
    .slice(0, MAX_EPUB_CHAPTERS);

  const chapters: string[] = [];
  let totalCharacters = 0;

  for (const path of chapterPaths) {
    if (!zip.file(path)) continue;
    const chapter = htmlToText(await readZipEntry(zip, path, 'EPUB'));
    if (!chapter) continue;

    totalCharacters += chapter.length;
    if (totalCharacters > MAX_ARCHIVE_TEXT_CHARS) {
      throw new Error('The EPUB contains more readable text than the import limit allows.');
    }
    chapters.push(chapter);
  }

  const text = chapters.join('\n\n').trim();
  if (!text) {
    throw new Error('The EPUB contains no readable text. DRM-protected books are not supported.');
  }

  return text;
}

function collectDocxTextRuns(node: unknown, output: string[] = []): string[] {
  if (Array.isArray(node)) {
    for (const item of node) collectDocxTextRuns(item, output);
    return output;
  }

  if (!isRecord(node)) return output;

  for (const [key, value] of Object.entries(node)) {
    if (localName(key) === 't') {
      if (typeof value === 'string' || typeof value === 'number') {
        output.push(String(value));
      } else {
        collectDocxTextRuns(value, output);
      }
    } else if (!key.startsWith('@_')) {
      collectDocxTextRuns(value, output);
    }
  }

  return output;
}

function collectDocxParagraphs(node: unknown, output: string[] = []): string[] {
  if (Array.isArray(node)) {
    for (const item of node) collectDocxParagraphs(item, output);
    return output;
  }

  if (!isRecord(node)) return output;

  for (const [key, value] of Object.entries(node)) {
    if (localName(key) === 'p') {
      const text = collectDocxTextRuns(value).join('').trim();
      if (text) output.push(text);
    } else if (!key.startsWith('@_')) {
      collectDocxParagraphs(value, output);
    }
  }

  return output;
}

export async function extractDocxText(buffer: ArrayBuffer): Promise<string> {
  const zip = await loadZip(buffer, 'DOCX');
  const documentXml = await readZipEntry(zip, 'word/document.xml', 'DOCX');
  const document = xmlParser.parse(documentXml) as unknown;
  const paragraphs = collectDocxParagraphs(document);
  const text = paragraphs.join('\n\n').trim();

  if (!text) {
    throw new Error('The DOCX file contains no readable text.');
  }

  if (text.length > MAX_ARCHIVE_TEXT_CHARS) {
    throw new Error('The DOCX file contains more readable text than the import limit allows.');
  }

  return text;
}
